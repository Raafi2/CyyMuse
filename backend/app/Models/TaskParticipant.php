<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TaskParticipant extends Model
{
    protected $fillable = ['task_id', 'account_id', 'participant_role', 'joined_via'];

    public function task()
    {
        return $this->belongsTo(Task::class);
    }

    public function account()
    {
        return $this->belongsTo(Account::class);
    }
}
