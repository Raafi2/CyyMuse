<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PairingCode extends Model
{
    protected $fillable = ['code_hash', 'challenge_phrase', 'expires_at', 'used_at'];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'used_at' => 'datetime',
        ];
    }

    public function isExpired(): bool
    {
        return $this->expires_at->isPast();
    }
}
