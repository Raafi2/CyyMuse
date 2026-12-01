<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class TaskTemplate extends Model
{
    use HasUuids;

    protected $fillable = ['name', 'brief', 'kind', 'mode', 'usage_count', 'last_used_at'];

    protected function casts(): array
    {
        return [
            'last_used_at' => 'datetime',
            'usage_count' => 'integer',
        ];
    }

    /**
     * Buat tugas baru dari template ini.
     */
    public function createTask(string $createdBy, ?string $idempotencyKey = null): Task
    {
        $this->increment('usage_count');
        $this->update(['last_used_at' => now()]);

        return Task::create([
            'title' => $this->name,
            'brief' => $this->brief,
            'kind' => $this->kind,
            'mode' => $this->mode,
            'status' => 'baru',
            'created_by' => $createdBy,
            'idempotency_key' => $idempotencyKey ?? (string) \Illuminate\Support\Str::uuid(),
            'template_id' => $this->id,
        ]);
    }
}
