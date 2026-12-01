<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\ActivityLog;
use App\Models\Message;
use App\Models\Room;
use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class ChatController extends Controller
{
    public function rooms()
    {
        return response()->json([
            'data' => Room::with('members')->orderByDesc('updated_at')->get(),
        ]);
    }

    public function privateRoom(Account $account)
    {
        $title = "Privat: {$account->display_name}";
        $room = Room::where('kind', 'privat')
            ->whereHas('members', function ($q) use ($account) {
                $q->where('member_kind', 'account')->where('member_id', $account->id);
            })
            ->first();

        if (!$room) {
            $room = Room::create([
                'kind' => 'privat',
                'title' => $title,
            ]);
            $room->members()->create(['member_kind' => 'owner', 'member_id' => null]);
            $room->members()->create(['member_kind' => 'account', 'member_id' => $account->id]);
        }

        return response()->json(['data' => $room->load('members')]);
    }

    public function messages(Room $room, Request $request)
    {
        $messages = $room->messages()
            ->orderByDesc('created_at')
            ->limit($request->integer('limit', 50))
            ->get()
            ->reverse()
            ->values();

        return response()->json(['data' => $messages]);
    }

    public function send(Room $room, Request $request)
    {
        set_time_limit(300);
        $request->validate([
            'body' => 'required|string',
            'sender_kind' => 'nullable|in:owner,account,system',
            'sender_id' => 'nullable|uuid',
            'sender_name' => 'nullable|string|max:100',
            'recipient_name' => 'nullable|string|max:255',
            'recipient_ids' => 'nullable|array',
            'recipient_ids.*' => 'uuid',
            'is_task' => 'nullable|boolean',
            'is_always' => 'nullable|boolean',
            'idempotency_key' => 'nullable|string',
        ]);

        $idempotencyKey = $request->idempotency_key ?? (string) Str::uuid();

        $existing = Message::where('idempotency_key', $idempotencyKey)->first();
        if ($existing) {
            return response()->json(['data' => $existing, 'duplicate' => true]);
        }

        $senderKind = $request->sender_kind ?? 'owner';
        $senderName = $request->sender_name ?: ($senderKind === 'owner' ? 'Owner' : 'Muse');
        $recipientName = $request->recipient_name ?: 'Semua';

        $message = Message::create([
            'room_id' => $room->id,
            'sender_kind' => $senderKind,
            'sender_id' => $request->sender_id,
            'sender_name' => $senderName,
            'recipient_name' => $recipientName,
            'body' => $request->body,
            'idempotency_key' => $idempotencyKey,
        ]);

        $room->touch();

        $replies = [];
        $replyError = null;
        $createdTask = null;

        if ($senderKind === 'owner') {
            $bodyLower = strtolower($request->body);
            $isAlways = $request->boolean('is_always')
                || str_starts_with($bodyLower, 'always:')
                || str_contains($bodyLower, '#always');
            $isTask = $isAlways
                || $request->boolean('is_task')
                || str_starts_with($bodyLower, 'tugas:')
                || str_starts_with($bodyLower, '/tugas');

            // Tentukan target akun-akun nyata yang harus menjawab / mengerjakan
            $targets = $this->resolveTargetAccounts($room, $recipientName, $request->input('recipient_ids', []));

            if ($targets->isEmpty()) {
                $errMsg = Message::create([
                    'room_id' => $room->id,
                    'sender_kind' => 'system',
                    'sender_name' => 'Sistem',
                    'recipient_name' => $senderName,
                    'body' => 'Tidak ada akun Muse terhubung dengan token aktif. Sambungkan akun di menu Akun terlebih dahulu.',
                    'idempotency_key' => (string) Str::uuid(),
                ]);
                $replies[] = $errMsg;
                $replyError = 'Tidak ada akun Muse terhubung';
            } else {
                // Jika ditandai sebagai tugas (atau perintah kerja), buat entri di Daftar Tugas
                if ($isTask) {
                    $cleanTitle = preg_replace('/^(tugas:|always:|\/tugas)\s*/i', '', trim($request->body));
                    $createdTask = Task::create([
                        'title' => Str::limit($cleanTitle, 120),
                        'brief' => $request->body,
                        'kind' => 'chat',
                        'mode' => $targets->count() > 1 ? 'semua' : 'ditugaskan',
                        'status' => 'dikerjakan',
                        'is_always' => $isAlways,
                        'created_by' => 'owner',
                        'room_id' => $room->id,
                        'idempotency_key' => 'chat_task_' . $message->id,
                    ]);
                    foreach ($targets as $acc) {
                        $createdTask->participants()->attach($acc->id, [
                            'participant_role' => 'pelaksana',
                            'joined_via' => 'chat',
                        ]);
                    }
                    ActivityLog::create([
                        'actor' => 'owner',
                        'action' => 'tugas_dari_chat',
                        'subject' => $createdTask->id,
                        'detail' => ['title' => $createdTask->title, 'is_always' => $isAlways, 'pelaksana' => $targets->pluck('display_name')],
                    ]);
                }

                // Kirim ke masing-masing target Muse secara nyata via Bridge CDP
                foreach ($targets as $acc) {
                    [$rep, $err] = $this->executeMuseChat($room, $message, $acc, $targets->count() > 1);
                    if ($rep) {
                        $replies[] = $rep;
                    }
                    if ($err) {
                        $replyError = $err;
                    }
                }

                if ($createdTask && !$isAlways) {
                    $createdTask->update(['status' => $replyError && count($replies) === 0 ? 'gagal' : 'selesai']);
                }
            }
        }

        return response()->json([
            'data' => $message,
            'reply' => $replies[0] ?? null,
            'replies' => $replies,
            'task' => $createdTask?->load('pelaksana'),
            'error' => $replyError,
        ], 201);
    }

    protected function resolveTargetAccounts(Room $room, string $recipientName, array $recipientIds)
    {
        if (!empty($recipientIds)) {
            return Account::whereIn('id', $recipientIds)
                ->where('auth_status', 'terhubung')
                ->whereNotNull('session_token_enc')
                ->get();
        }

        if ($room->kind === 'privat') {
            $memberIds = $room->members()
                ->where('member_kind', 'account')
                ->pluck('member_id')
                ->filter();
            if ($memberIds->isNotEmpty()) {
                return Account::whereIn('id', $memberIds)
                    ->where('auth_status', 'terhubung')
                    ->whereNotNull('session_token_enc')
                    ->get();
            }
        }

        if ($recipientName && $recipientName !== 'Semua') {
            // Bisa berisi satu nama atau beberapa nama dipisah koma
            $names = array_map('trim', explode(',', $recipientName));
            $matched = Account::whereIn('display_name', $names)
                ->where('auth_status', 'terhubung')
                ->whereNotNull('session_token_enc')
                ->get();
            if ($matched->isNotEmpty()) {
                return $matched;
            }
        }

        // Untuk 'Semua' di Ruang Utama: pilih semua akun terhubung (atau Manager + member)
        return Account::where('auth_status', 'terhubung')
            ->whereNotNull('session_token_enc')
            ->orderByRaw("CASE WHEN role = 'manager' THEN 0 ELSE 1 END")
            ->orderBy('last_used_at')
            ->get();
    }

    protected function executeMuseChat(Room $room, Message $incomingMessage, Account $account, bool $isGroupDiscussion): array
    {
        $senderName = $incomingMessage->sender_name ?: 'Owner';

        $recent = $room->messages()
            ->where('id', '!=', $incomingMessage->id)
            ->orderByDesc('created_at')
            ->limit(6)
            ->get()
            ->reverse();

        $historyLines = [];
        foreach ($recent as $m) {
            $who = $m->sender_name ?: ($m->sender_kind === 'owner' ? 'Owner' : 'Muse');
            $historyLines[] = "{$who}: {$m->body}";
        }

        $roleHint = $isGroupDiscussion
            ? "Kamu adalah {$account->display_name} dan sedang berdiskusi bersama Muse lain di '{$room->title}'."
            : "Kamu adalah {$account->display_name} di '{$room->title}'.";

        $prompt = "{$roleHint} Jawablah pesan berikut secara natural, akurat, dan ringkas sesuai peranmu.\n";
        if (!empty($historyLines)) {
            $prompt .= "\nRiwayat obrolan terakhir:\n" . implode("\n", $historyLines) . "\n";
        }
        $prompt .= "\nPesan baru dari {$senderName} untuk {$incomingMessage->recipient_name}:\n{$incomingMessage->body}";

        $bridgeUrl = config('services.bridge.url', 'http://127.0.0.1:18620');
        $bridgeSecret = config('services.bridge.secret', '');

        try {
            $token = decrypt($account->session_token_enc);
            $response = Http::withToken($bridgeSecret)
                ->timeout(190)
                ->post("$bridgeUrl/chat", [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                    'prompt' => $prompt,
                    'timeout' => 180,
                ]);

            if (!$response->successful()) {
                $detail = $response->json('detail') ?? $response->json('error') ?? $response->body();
                if ($response->status() === 401) {
                    $account->update([
                        'auth_status' => 'token_kedaluwarsa',
                        'health_status' => 'bermasalah',
                    ]);
                }
                $errMsg = Message::create([
                    'room_id' => $room->id,
                    'sender_kind' => 'system',
                    'sender_name' => 'Sistem',
                    'recipient_name' => $senderName,
                    'body' => "Gagal mendapat balasan dari {$account->display_name} (muse.ai): {$detail}",
                    'idempotency_key' => (string) Str::uuid(),
                ]);
                return [$errMsg, $detail];
            }

            $res = $response->json();
            $replyText = trim($res['reply'] ?? '');

            $updates = [
                'last_used_at' => now(),
                'use_count' => $account->use_count + 1,
                'health_status' => 'sehat',
            ];
            if (!empty($res['rotated_cookies'])) {
                $updates['session_token_enc'] = encrypt($res['rotated_cookies']);
            }
            $account->update($updates);

            if ($replyText === '') {
                return [null, 'Respon kosong dari muse.ai'];
            }

            $replyMessage = Message::create([
                'room_id' => $room->id,
                'sender_kind' => 'account',
                'sender_id' => $account->id,
                'sender_name' => $account->display_name,
                'recipient_name' => $senderName,
                'body' => $replyText,
                'idempotency_key' => (string) Str::uuid(),
            ]);

            $room->touch();

            return [$replyMessage, null];
        } catch (\Exception $e) {
            $errMsg = Message::create([
                'room_id' => $room->id,
                'sender_kind' => 'system',
                'sender_name' => 'Sistem',
                'recipient_name' => $senderName,
                'body' => "Kesalahan koneksi ke bridge muse.ai ({$account->display_name}): " . $e->getMessage(),
                'idempotency_key' => (string) Str::uuid(),
            ]);
            return [$errMsg, $e->getMessage()];
        }
    }

    public function createRoom(Request $request)
    {
        $request->validate([
            'kind' => 'required|in:utama,privat',
            'title' => 'required|string|max:255',
            'member_ids' => 'nullable|array',
            'member_ids.*' => 'uuid',
        ]);

        $room = Room::create([
            'kind' => $request->kind,
            'title' => $request->title,
        ]);

        $room->members()->create(['member_kind' => 'owner', 'member_id' => null]);

        foreach ($request->input('member_ids', []) as $memberId) {
            $room->members()->create(['member_kind' => 'account', 'member_id' => $memberId]);
        }

        return response()->json(['data' => $room->load('members')], 201);
    }
}
