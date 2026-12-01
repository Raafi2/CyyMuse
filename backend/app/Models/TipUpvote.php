<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TipUpvote extends Model
{
    protected $fillable = ['tip_id', 'voter_id'];

    public function tip()
    {
        return $this->belongsTo(Tip::class);
    }
}
