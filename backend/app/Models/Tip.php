<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Tip extends Model
{
    use HasUuids;

    protected $fillable = [
        'author_account_id', 'title', 'body', 'category', 'pinned_by_manager', 'upvote_count',
    ];

    protected function casts(): array
    {
        return [
            'pinned_by_manager' => 'boolean',
            'upvote_count' => 'integer',
        ];
    }

    public function author()
    {
        return $this->belongsTo(Account::class, 'author_account_id');
    }

    public function upvotes()
    {
        return $this->hasMany(TipUpvote::class);
    }

    public function scopeTopRated($query)
    {
        return $query->orderByDesc('upvote_count')->orderByDesc('created_at');
    }
}
