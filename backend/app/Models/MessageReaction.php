<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MessageReaction extends Model
{
    protected $fillable = ['message_id', 'actor_id', 'emoji'];

    public function message()
    {
        return $this->belongsTo(Message::class);
    }
}
