<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\ActivityLog;
use App\Models\Notification;
use App\Models\Task;
use Illuminate\Http\Request;

class HealthController extends Controller
{
    public function health()
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'cyymuse-backend',
            'pool' => [
                'connected' => Account::where('auth_status', 'terhubung')->count(),
                'healthy' => Account::healthy()->count(),
                'at_limit' => Account::where('limit_used_pct', '>=', 90)->count(),
                'disconnected' => Account::where('auth_status', 'terputus')->count(),
            ],
            'tasks' => [
                'working' => Task::where('status', 'dikerjakan')->count(),
                'queued' => Task::where('status', 'antre')->count(),
                'completed_today' => Task::where('status', 'selesai')
                    ->whereDate('updated_at', today())->count(),
            ],
        ]);
    }

    public function activityLog(Request $request)
    {
        $limit = $request->integer('limit', 20);
        return response()->json([
            'data' => ActivityLog::orderByDesc('created_at')->limit($limit)->get(),
        ]);
    }
}
