<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    use HasUuids;

    protected $fillable = ['recipient', 'type', 'title', 'body', 'data', 'read'];

    protected function casts(): array
    {
        return [
            'data' => 'array',
            'read' => 'boolean',
        ];
    }

    public function scopeUnread($query)
    {
        return $query->where('read', false);
    }

    public function scopeForOwner($query)
    {
        return $query->where('recipient', 'owner');
    }
}
