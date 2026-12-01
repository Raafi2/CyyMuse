<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class BrowserSession extends Model
{
    use HasUuids;

    protected $fillable = [
        'account_id', 'vm_state', 'takeover_by_owner', 'takeover_started_at', 'tabs',
    ];

    protected function casts(): array
    {
        return [
            'takeover_by_owner' => 'boolean',
            'takeover_started_at' => 'datetime',
            'tabs' => 'array',
        ];
    }

    public function account()
    {
        return $this->belongsTo(Account::class);
    }
}
