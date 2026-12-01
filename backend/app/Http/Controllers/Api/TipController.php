<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tip;
use App\Models\TipUpvote;
use Illuminate\Http\Request;

class TipController extends Controller
{
    public function index(Request $request)
    {
        $query = Tip::with('author:id,display_name');

        $sort = $request->query('sort', 'top');
        $query = match ($sort) {
            'top' => $query->topRated(),
            'new' => $query->orderByDesc('created_at'),
            default => $query->topRated(),
        };

        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'author_account_id' => 'required|uuid|exists:accounts,id',
            'title' => 'required|string|max:255',
            'body' => 'required|string',
            'category' => 'nullable|string|max:50',
        ]);

        $tip = Tip::create($request->only('author_account_id', 'title', 'body', 'category'));

        return response()->json(['data' => $tip], 201);
    }

    public function upvote(Tip $tip, Request $request)
    {
        $request->validate(['voter_id' => 'required|uuid|exists:accounts,id']);

        // Author tidak bisa upvote tips sendiri
        if ($tip->author_account_id === $request->voter_id) {
            return response()->json(['error' => 'Tidak bisa upvote tips sendiri'], 422);
        }

        // Satu akun satu suara
        $exists = TipUpvote::where('tip_id', $tip->id)->where('voter_id', $request->voter_id)->exists();
        if ($exists) {
            return response()->json(['error' => 'Sudah pernah upvote'], 422);
        }

        TipUpvote::create(['tip_id' => $tip->id, 'voter_id' => $request->voter_id]);
        $tip->increment('upvote_count');

        return response()->json(['data' => $tip->fresh(), 'upvote_count' => $tip->fresh()->upvote_count]);
    }

    public function pin(Tip $tip)
    {
        $tip->update(['pinned_by_manager' => !$tip->pinned_by_manager]);
        return response()->json(['data' => $tip->fresh()]);
    }
}
