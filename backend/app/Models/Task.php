<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Task extends Model
{
    use HasUuids;

    protected $fillable = [
        'title', 'brief', 'kind', 'mode', 'status', 'is_always',
        'created_by', 'manager_note', 'idempotency_key',
        'sticky_account_id', 'checkpoint', 'attempt_count',
        'priority', 'parent_task_id', 'template_id', 'room_id',
    ];

    protected function casts(): array
    {
        return [
            'checkpoint' => 'array',
            'attempt_count' => 'integer',
            'priority' => 'integer',
            'is_always' => 'boolean',
        ];
    }

    // --- Relationships ---

    public function participants()
    {
        return $this->belongsToMany(Account::class, 'task_participants')
            ->withPivot('participant_role', 'joined_via')
            ->withTimestamps();
    }

    public function pelaksana()
    {
        return $this->participants()->wherePivot('participant_role', 'pelaksana');
    }

    public function room()
    {
        return $this->belongsTo(Room::class);
    }

    public function template()
    {
        return $this->belongsTo(TaskTemplate::class);
    }

    public function parentTask()
    {
        return $this->belongsTo(Task::class, 'parent_task_id');
    }

    // --- Scopes ---

    public function scopeActive($query)
    {
        return $query->whereIn('status', ['baru', 'antre', 'dikerjakan']);
    }

    public function scopeQueued($query)
    {
        return $query->where('status', 'antre')
                     ->orderByDesc('priority')
                     ->orderBy('created_at');
    }

    // --- State transitions (§12 — tanpa approval gate) ---

    public function markQueued(): void
    {
        $this->update(['status' => 'antre']);
    }

    public function markWorking(string $accountId, string $joinedVia = 'manager'): void
    {
        $this->update([
            'status' => 'dikerjakan',
            'attempt_count' => $this->attempt_count + 1,
        ]);
        $this->participants()->syncWithoutDetaching([
            $accountId => [
                'participant_role' => 'pelaksana',
                'joined_via' => $joinedVia,
            ],
        ]);
    }

    public function markCompleted(?string $managerNote = null): void
    {
        $this->update([
            'status' => 'selesai',
            'manager_note' => $managerNote,
        ]);
    }

    public function markFailed(string $reason): void
    {
        $this->update([
            'status' => 'gagal',
            'manager_note' => $reason,
        ]);
    }

    public function markCancelled(string $reason = ''): void
    {
        $this->update([
            'status' => 'dibatalkan',
            'manager_note' => $reason,
        ]);
    }

    public function updateCheckpoint(array $checkpoint): void
    {
        $this->update(['checkpoint' => $checkpoint]);
    }
}
