<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\AuditLog;
use App\Models\Message;
use App\Models\Room;
use App\Models\Task;
use App\Models\TaskTemplate;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SystemController extends Controller
{
    /**
     * Export all system data (Accounts, Templates, Tasks, Chat Rooms & Messages) to JSON.
     */
    public function export(Request $request)
    {
        $accounts = Account::all()->map(function ($acc) {
            $token = null;
            if ($acc->session_token_enc) {
                try {
                    $token = decrypt($acc->session_token_enc);
                } catch (\Exception $e) {
                    $token = null;
                }
            }

            return [
                'id' => $acc->id,
                'identity_key' => $acc->identity_key,
                'display_name' => $acc->display_name,
                'role' => $acc->role,
                'plan' => $acc->plan,
                'limit_used_pct' => $acc->limit_used_pct,
                'bonus_token_balance' => $acc->bonus_token_balance,
                'muse_joined_at' => $acc->muse_joined_at?->toIso8601String(),
                'connected_at' => $acc->connected_at?->toIso8601String(),
                'redeem_status' => $acc->redeem_status,
                'auth_status' => $acc->auth_status,
                'health_status' => $acc->health_status,
                'session_token' => $token,
                'token_fingerprint' => $acc->token_fingerprint,
            ];
        });

        $templates = TaskTemplate::all();
        $tasks = Task::with('participants')->get();
        $rooms = Room::with(['messages' => function ($q) {
            $q->orderBy('created_at', 'asc')->limit(100);
        }])->get();

        $payload = [
            'app' => 'CyyMuse',
            'version' => '1.0.0',
            'exported_at' => now()->toIso8601String(),
            'data' => [
                'accounts' => $accounts,
                'task_templates' => $templates,
                'tasks' => $tasks,
                'rooms' => $rooms,
            ],
        ];

        if ($request->query('download') === '1' || $request->header('Accept') === 'application/octet-stream') {
            $filename = 'cyymuse_export_' . date('Ymd_His') . '.json';
            return response()->json($payload, 200, [
                'Content-Disposition' => "attachment; filename=\"$filename\"",
                'Content-Type' => 'application/json',
            ]);
        }

        return response()->json($payload);
    }

    /**
     * Import system data from JSON.
     */
    public function import(Request $request)
    {
        $data = null;

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $content = file_get_contents($file->getRealPath());
            $data = json_decode($content, true);
        } else {
            $data = $request->all();
        }

        if (is_array($data) && isset($data['data']) && is_array($data['data'])) {
            $data = $data['data'];
        }

        if (!$data || !is_array($data)) {
            return response()->json(['error' => 'Format file atau payload JSON tidak valid.'], 422);
        }

        // Dukungan format MusangAPI accounts.json (array langsung berisi akun)
        if (array_is_list($data)) {
            $data = ['accounts' => $data];
        }

        $imported = [
            'accounts' => 0,
            'task_templates' => 0,
            'tasks' => 0,
            'messages' => 0,
        ];

        DB::beginTransaction();
        try {
            // 1. Import Accounts (mendukung format CyyMuse maupun format MusangAPI)
            if (isset($data['accounts']) && is_array($data['accounts'])) {
                foreach ($data['accounts'] as $accData) {
                    $cookies = $accData['cookies'] ?? null;
                    $token = $accData['session_token'] ?? ($cookies ? json_encode($cookies) : null);
                    if (!$token && empty($accData['display_name']) && empty($accData['label'])) {
                        continue;
                    }
                    $sessVal = is_array($cookies) ? ($cookies['hatch_sess'] ?? '') : ($token ?? '');
                    $identityKey = $accData['identity_key']
                        ?? (!empty($sessVal) ? 'muse_' . substr(hash('sha256', $sessVal), 0, 16) : ('muse_' . Str::random(12)));
                    $tokenEnc = $token ? encrypt($token) : null;
                    $fingerprint = $sessVal ? substr($sessVal, -4) : ($accData['token_fingerprint'] ?? 'none');
                    $displayName = $accData['display_name'] ?? $accData['label'] ?? 'Muse';
                    $limitPct = $accData['limit_used_pct']
                        ?? ($accData['quota']['weekly_used_pct'] ?? null);
                    $plan = $accData['plan'] ?? ($accData['quota']['plan'] ?? 'Free');

                    Account::updateOrCreate(
                        ['identity_key' => $identityKey],
                        [
                            'display_name' => $displayName,
                            'role' => $accData['role'] ?? 'member',
                            'plan' => $plan,
                            'limit_used_pct' => $limitPct !== null ? (int) round($limitPct) : null,
                            'bonus_token_balance' => $accData['bonus_token_balance'] ?? 0,
                            'muse_joined_at' => $accData['muse_joined_at'] ?? null,
                            'connected_at' => $accData['connected_at'] ?? now(),
                            'redeem_status' => $accData['redeem_status'] ?? 'belum',
                            'auth_status' => $accData['auth_status'] ?? 'terhubung',
                            'health_status' => $accData['health_status'] ?? 'belum_dites',
                            'session_token_enc' => $tokenEnc,
                            'token_fingerprint' => $fingerprint,
                        ]
                    );
                    $imported['accounts']++;
                }
            }

            // 2. Import Task Templates
            if (isset($data['task_templates']) && is_array($data['task_templates'])) {
                foreach ($data['task_templates'] as $tmpl) {
                    TaskTemplate::updateOrCreate(
                        ['name' => $tmpl['name']],
                        [
                            'brief' => $tmpl['brief'] ?? '',
                            'kind' => $tmpl['kind'] ?? 'chat',
                            'mode' => $tmpl['mode'] ?? 'ditugaskan',
                            'target_account_id' => $tmpl['target_account_id'] ?? null,
                        ]
                    );
                    $imported['task_templates']++;
                }
            }

            // 3. Import Rooms & Messages
            if (isset($data['rooms']) && is_array($data['rooms'])) {
                foreach ($data['rooms'] as $roomData) {
                    $room = Room::firstOrCreate(
                        ['title' => $roomData['title'] ?? 'Ruang Utama Kantor'],
                        ['kind' => $roomData['kind'] ?? 'utama']
                    );

                    if (isset($roomData['messages']) && is_array($roomData['messages'])) {
                        foreach ($roomData['messages'] as $msg) {
                            $idempotencyKey = $msg['idempotency_key'] ?? (string) Str::uuid();
                            $existing = Message::where('idempotency_key', $idempotencyKey)->first();
                            if (!$existing) {
                                Message::create([
                                    'room_id' => $room->id,
                                    'sender_kind' => $msg['sender_kind'] ?? 'account',
                                    'sender_id' => $msg['sender_id'] ?? null,
                                    'sender_name' => $msg['sender_name'] ?? 'Muse',
                                    'recipient_name' => $msg['recipient_name'] ?? 'Semua',
                                    'body' => $msg['body'] ?? '',
                                    'idempotency_key' => $idempotencyKey,
                                ]);
                                $imported['messages']++;
                            }
                        }
                    }
                }
            }

            DB::commit();

            AuditLog::create([
                'actor' => 'owner',
                'action' => 'import_data',
                'subject' => null,
                'detail' => $imported,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Import berhasil diselesaikan.',
                'imported' => $imported,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['error' => 'Gagal mengimpor data: ' . $e->getMessage()], 500);
        }
    }
}
