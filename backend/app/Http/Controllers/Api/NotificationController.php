<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $query = Notification::forOwner()->orderByDesc('created_at');

        if ($request->boolean('unread_only')) {
            $query->unread();
        }

        return response()->json([
            'data' => $query->limit(50)->get(),
            'unread_count' => Notification::forOwner()->unread()->count(),
        ]);
    }

    public function markRead(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'uuid',
        ]);

        Notification::whereIn('id', $request->ids)->update(['read' => true]);

        return response()->json([
            'ok' => true,
            'unread_count' => Notification::forOwner()->unread()->count(),
        ]);
    }

    public function markAllRead()
    {
        Notification::forOwner()->unread()->update(['read' => true]);
        return response()->json(['ok' => true, 'unread_count' => 0]);
    }

    public function unreadCount()
    {
        return response()->json([
            'unread_count' => Notification::forOwner()->unread()->count(),
        ]);
    }
}
