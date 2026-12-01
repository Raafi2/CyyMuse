<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Message extends Model
{
    use HasUuids;

    protected $fillable = [
        'room_id',
        'sender_kind',
        'sender_id',
        'sender_name',
        'recipient_name',
        'body',
        'idempotency_key',
    ];

    public function room()
    {
        return $this->belongsTo(Room::class);
    }

    public function reactions()
    {
        return $this->hasMany(MessageReaction::class);
    }
}
