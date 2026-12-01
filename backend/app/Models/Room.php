<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Room extends Model
{
    use HasUuids;

    protected $fillable = ['kind', 'task_id', 'title'];

    public function members()
    {
        return $this->hasMany(RoomMember::class);
    }

    public function messages()
    {
        return $this->hasMany(Message::class)->orderBy('created_at');
    }

    public function task()
    {
        return $this->belongsTo(Task::class);
    }
}
