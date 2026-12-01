<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TaskTemplate;
use Illuminate\Http\Request;

class TaskTemplateController extends Controller
{
    public function index()
    {
        return response()->json([
            'data' => TaskTemplate::orderByDesc('usage_count')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'brief' => 'required|string',
            'kind' => 'nullable|in:chat,riset,browser,dokumen,lainnya',
            'mode' => 'nullable|in:ditugaskan,claim,semua',
        ]);

        $template = TaskTemplate::create($request->only('name', 'brief', 'kind', 'mode'));

        return response()->json(['data' => $template], 201);
    }

    public function update(Request $request, TaskTemplate $taskTemplate)
    {
        $request->validate([
            'name' => 'sometimes|string|max:255',
            'brief' => 'sometimes|string',
            'kind' => 'sometimes|in:chat,riset,browser,dokumen,lainnya',
            'mode' => 'sometimes|in:ditugaskan,claim,semua',
        ]);

        $taskTemplate->update($request->only('name', 'brief', 'kind', 'mode'));

        return response()->json(['data' => $taskTemplate]);
    }

    public function destroy(TaskTemplate $taskTemplate)
    {
        $taskTemplate->delete();
        return response()->json(['ok' => true]);
    }
}
