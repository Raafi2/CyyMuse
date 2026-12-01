<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class InviteRedeemHistory extends Model
{
    use HasUuids;

    protected $fillable = [
        'code_fingerprint', 'inviter_account_id', 'target_account_id', 'redeemed_at',
    ];

    protected function casts(): array
    {
        return ['redeemed_at' => 'datetime'];
    }
}
