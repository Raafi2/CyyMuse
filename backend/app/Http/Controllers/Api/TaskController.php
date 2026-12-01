<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\ActivityLog;
use App\Models\Notification;
use App\Models\Room;
use App\Models\Task;
use App\Models\TaskTemplate;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class TaskController extends Controller
{
    public function index(Request $request)
    {
        $query = Task::with(['pelaksana', 'room']);

        if ($request->query('status') === 'active') {
            $query->active();
        } elseif ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return response()->json([
            'data' => $query->orderByDesc('priority')->orderByDesc('created_at')->get(),
        ]);
    }

    public function show(Task $task)
    {
        return response()->json([
            'data' => $task->load(['participants', 'room.messages', 'template']),
        ]);
    }

    /**
     * Buat tugas baru — LANGSUNG dikerjakan tanpa approval (aturan Owner).
     * State: Baru → langsung Dikerjakan (atau Antre jika slot penuh)
     */
    public function store(Request $request)
    {
        $request->validate([
            'title' => 'required|string|max:255',
            'brief' => 'nullable|string',
            'kind' => 'nullable|in:chat,riset,browser,dokumen,lainnya',
            'mode' => 'nullable|in:ditugaskan,claim,semua',
            'account_id' => 'nullable|uuid',
            'idempotency_key' => 'nullable|string',
            'template_id' => 'nullable|uuid|exists:task_templates,id',
            'priority' => 'nullable|integer|in:0,1',
        ]);

        // Idempotency check
        $idempotencyKey = $request->idempotency_key ?? (string) Str::uuid();
        $existing = Task::where('idempotency_key', $idempotencyKey)->first();
        if ($existing) {
            return response()->json(['data' => $existing, 'duplicate' => true]);
        }

        // Buat dari template jika ada
        if ($request->template_id) {
            $template = TaskTemplate::findOrFail($request->template_id);
            $task = $template->createTask('owner', $idempotencyKey);
        } else {
            $task = Task::create([
                'title' => $request->title,
                'brief' => $request->brief,
                'kind' => $request->kind ?? 'chat',
                'mode' => $request->mode ?? 'ditugaskan',
                'status' => 'baru',
                'created_by' => 'owner',
                'idempotency_key' => $idempotencyKey,
                'priority' => $request->priority ?? 0,
            ]);
        }

        // Buat thread room untuk tugas
        $room = Room::create([
            'kind' => 'tugas',
            'task_id' => $task->id,
            'title' => "Tugas: {$task->title}",
        ]);
        $task->update(['room_id' => $room->id]);

        // Langsung assign & kerjakan (tanpa approval)
        $this->autoAssignAndStart($task, $request->account_id);

        ActivityLog::create([
            'actor' => 'owner',
            'action' => 'task_created',
            'subject' => $task->id,
            'detail' => ['title' => $task->title, 'mode' => $task->mode],
        ]);

        return response()->json(['data' => $task->fresh()->load('pelaksana')], 201);
    }

    /**
     * Auto-assign: pilih akun terbaik dan langsung mulai.
     */
    private function autoAssignAndStart(Task $task, ?string $preferredAccountId = null): void
    {
        $maxConcurrent = (int) config('cyymuse.max_concurrent_tasks', 3);
        $runningCount = Task::where('status', 'dikerjakan')->count();

        if ($runningCount >= $maxConcurrent) {
            $task->markQueued();
            return;
        }

        // Pilih akun
        $account = null;

        if ($preferredAccountId) {
            $account = Account::healthy()->find($preferredAccountId);
        }

        if (!$account) {
            $account = $this->pickBestAccount($task);
        }

        if (!$account) {
            $task->markQueued();
            Notification::create([
                'recipient' => 'owner',
                'type' => 'all_unhealthy',
                'title' => 'Semua akun tidak tersedia',
                'body' => "Tugas \"{$task->title}\" masuk antrean karena tidak ada akun sehat.",
            ]);
            return;
        }

        $task->markWorking($account->id, 'manager');

        // Update LRU
        $account->update(['last_used_at' => now(), 'use_count' => $account->use_count + 1]);
    }

    private function pickBestAccount(Task $task): ?Account
    {
        $candidates = Account::available()->get();

        if ($candidates->isEmpty()) {
            return null;
        }

        // Sticky check
        if ($task->sticky_account_id) {
            $sticky = $candidates->firstWhere('id', $task->sticky_account_id);
            if ($sticky) return $sticky;
        }

        // Score-based selection (§13.1)
        $allData = $candidates->toArray();
        $scored = $candidates->map(fn($a) => [
            'account' => $a,
            'score' => $a->routingScore($allData, $task->kind),
        ])->sortByDesc('score');

        return $scored->first()['account'] ?? null;
    }

    public function cancel(Task $task)
    {
        if (in_array($task->status, ['selesai', 'gagal', 'dibatalkan'])) {
            return response()->json(['error' => 'Tugas sudah dalam status akhir'], 422);
        }

        $task->markCancelled('Dibatalkan oleh Owner');

        ActivityLog::create([
            'actor' => 'owner',
            'action' => 'task_cancelled',
            'subject' => $task->id,
        ]);

        return response()->json(['data' => $task->fresh()]);
    }

    public function retry(Task $task)
    {
        $newTask = Task::create([
            'title' => $task->title,
            'brief' => $task->brief,
            'kind' => $task->kind,
            'mode' => $task->mode,
            'status' => 'baru',
            'created_by' => 'owner',
            'idempotency_key' => (string) Str::uuid(),
            'parent_task_id' => $task->id,
            'checkpoint' => $task->checkpoint,
            'priority' => 1,
        ]);

        $room = Room::create([
            'kind' => 'tugas',
            'task_id' => $newTask->id,
            'title' => "Tugas (ulang): {$newTask->title}",
        ]);
        $newTask->update(['room_id' => $room->id]);
        $this->autoAssignAndStart($newTask);

        return response()->json(['data' => $newTask->fresh()->load('pelaksana')], 201);
    }
}
