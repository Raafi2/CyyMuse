<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RoomMember extends Model
{
    protected $fillable = ['room_id', 'member_kind', 'member_id'];

    public function room()
    {
        return $this->belongsTo(Room::class);
    }
}
