<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Account extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'identity_key', 'display_name', 'role', 'plan',
        'limit_used_pct', 'limit_reset_at', 'weekly_reset_label', 'bonus_token_balance', 'extra_left',
        'muse_joined_at', 'connected_at', 'redeem_status',
        'session_token_enc', 'token_fingerprint',
        'auth_status', 'health_status',
        'last_used_at', 'use_count', 'last_keepalive_at',
        'proxy_label', 'proxy_credentials_enc', 'online_status', 'vm_state',
    ];

    protected $hidden = [
        'session_token_enc', 'proxy_credentials_enc',
    ];

    protected function casts(): array
    {
        return [
            'limit_reset_at' => 'datetime',
            'muse_joined_at' => 'datetime',
            'connected_at' => 'datetime',
            'last_used_at' => 'datetime',
            'last_keepalive_at' => 'datetime',
            'bonus_token_balance' => 'integer',
            'limit_used_pct' => 'integer',
            'use_count' => 'integer',
        ];
    }

    // --- Relationships ---

    public function tasks()
    {
        return $this->belongsToMany(Task::class, 'task_participants')
            ->withPivot('participant_role', 'joined_via')
            ->withTimestamps();
    }

    public function tips()
    {
        return $this->hasMany(Tip::class, 'author_account_id');
    }

    public function browserSession()
    {
        return $this->hasOne(BrowserSession::class);
    }

    public function rooms()
    {
        return $this->belongsToMany(Room::class, 'room_members', 'member_id', 'room_id');
    }

    // --- Scopes ---

    public function scopeHealthy($query)
    {
        return $query->where('auth_status', 'terhubung')
                     ->where('health_status', 'sehat');
    }

    public function scopeAvailable($query)
    {
        return $query->healthy()->where('limit_used_pct', '<', 90);
    }

    // --- Helpers ---

    public function isManager(): bool
    {
        return $this->role === 'manager';
    }

    public function isWithinRedeemWindow(): bool
    {
        if (!$this->muse_joined_at) return false;
        return $this->muse_joined_at->diffInHours(now()) <= 48;
    }

    public function redeemTimeRemaining(): ?string
    {
        if (!$this->isWithinRedeemWindow()) return null;
        return $this->muse_joined_at->addHours(48)->diffForHumans(now(), true);
    }

    /**
     * Routing score (§13.1 blueprint)
     * Hanya akun terhubung + sehat yang masuk kandidat. Skor 0–100.
     */
    public function routingScore(array $allAccounts = [], ?string $taskKind = null): float
    {
        $limitScore = 100 - ($this->limit_used_pct ?? 50);

        // LRU score: 100 untuk paling lama tidak dipakai
        $lruScore = 50;
        if (!empty($allAccounts)) {
            $sorted = collect($allAccounts)->sortBy('last_used_at')->values();
            $position = $sorted->search(fn($a) => $a['id'] === $this->id);
            $lruScore = $position !== false ? (($position / max(count($allAccounts) - 1, 1)) * 100) : 50;
        }

        $healthScore = match ($this->health_status) {
            'sehat' => 100,
            'belum_dites' => 60,
            default => 0,
        };

        $kindScore = 50; // default, bisa diperkaya dengan riwayat keberhasilan

        return (0.40 * $limitScore)
             + (0.25 * $lruScore)
             + (0.20 * $healthScore)
             + (0.15 * $kindScore);
    }
}
