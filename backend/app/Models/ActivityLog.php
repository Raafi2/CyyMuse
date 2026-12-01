<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class ActivityLog extends Model
{
    use HasUuids;

    protected $fillable = ['actor', 'action', 'subject', 'detail'];

    protected function casts(): array
    {
        return ['detail' => 'array'];
    }
}
