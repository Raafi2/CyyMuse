<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class BrowserController extends Controller
{
    private function bridgeUrl(): string
    {
        return config('services.bridge.url', 'http://127.0.0.1:18620');
    }

    private function bridgeSecret(): string
    {
        return config('services.bridge.secret', '');
    }

    private function getToken(Account $account): string
    {
        if (!$account->session_token_enc) {
            abort(400, 'Akun belum memiliki token sesi');
        }
        return decrypt($account->session_token_enc);
    }

    public function status(Account $account)
    {
        set_time_limit(60);
        try {
            $token = $this->getToken($account);
            $res = Http::withToken($this->bridgeSecret())
                ->timeout(30)
                ->post($this->bridgeUrl() . '/browser/status', [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                ]);
            $data = $res->json();
            if (!empty($data['vm_state'])) {
                $account->update(['vm_state' => $data['vm_state']]);
            }
            return response()->json($data, $res->status());
        } catch (\Exception $e) {
            return response()->json(['ok' => false, 'error' => $e->getMessage()], 502);
        }
    }

    public function open(Account $account, Request $request)
    {
        set_time_limit(120);
        try {
            $token = $this->getToken($account);
            $res = Http::withToken($this->bridgeSecret())
                ->timeout(90)
                ->post($this->bridgeUrl() . '/browser/open', [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                    'url' => $request->input('url', 'https://muse.ai/'),
                    'wake_vm' => $request->boolean('wake_vm', true),
                ]);
            $data = $res->json();
            if (!empty($data['vm_state'])) {
                $account->update([
                    'vm_state' => $data['vm_state'],
                    'online_status' => 'online',
                ]);
            }
            return response()->json($data, $res->status());
        } catch (\Exception $e) {
            return response()->json(['ok' => false, 'error' => $e->getMessage()], 502);
        }
    }

    public function navigate(Account $account, Request $request)
    {
        set_time_limit(120);
        $request->validate(['url' => 'required|string']);
        try {
            $token = $this->getToken($account);
            $res = Http::withToken($this->bridgeSecret())
                ->timeout(90)
                ->post($this->bridgeUrl() . '/browser/navigate', [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                    'url' => $request->input('url'),
                    'wake_vm' => true,
                ]);
            return response()->json($res->json(), $res->status());
        } catch (\Exception $e) {
            return response()->json(['ok' => false, 'error' => $e->getMessage()], 502);
        }
    }

    public function screenshot(Account $account)
    {
        set_time_limit(60);
        try {
            $token = $this->getToken($account);
            $res = Http::withToken($this->bridgeSecret())
                ->timeout(30)
                ->post($this->bridgeUrl() . '/browser/screenshot', [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                ]);
            return response()->json($res->json(), $res->status());
        } catch (\Exception $e) {
            return response()->json(['ok' => false, 'error' => $e->getMessage()], 502);
        }
    }

    public function interact(Account $account, Request $request)
    {
        set_time_limit(60);
        try {
            $res = Http::withToken($this->bridgeSecret())
                ->timeout(30)
                ->post($this->bridgeUrl() . '/browser/interact', [
                    'account_id' => $account->id,
                    'action' => $request->input('action', 'click'),
                    'x' => $request->input('x'),
                    'y' => $request->input('y'),
                    'delta_y' => $request->input('delta_y', 0),
                    'text' => $request->input('text'),
                    'key' => $request->input('key'),
                ]);
            return response()->json($res->json(), $res->status());
        } catch (\Exception $e) {
            return response()->json(['ok' => false, 'error' => $e->getMessage()], 502);
        }
    }

    public function takeover(Account $account, Request $request)
    {
        set_time_limit(60);
        try {
            $token = $this->getToken($account);
            $res = Http::withToken($this->bridgeSecret())
                ->timeout(30)
                ->post($this->bridgeUrl() . '/browser/takeover', [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                    'url' => $request->input('url', 'https://muse.ai/'),
                ]);

            AuditLog::create([
                'actor' => 'owner',
                'action' => 'ambil_alih_browser',
                'subject' => $account->id,
                'detail' => ['display_name' => $account->display_name],
            ]);

            return response()->json($res->json(), $res->status());
        } catch (\Exception $e) {
            return response()->json(['ok' => false, 'error' => $e->getMessage()], 502);
        }
    }

    public function stop(Account $account)
    {
        set_time_limit(60);
        try {
            $token = $this->getToken($account);
            $res = Http::withToken($this->bridgeSecret())
                ->timeout(30)
                ->post($this->bridgeUrl() . '/browser/stop', [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                ]);
            $account->update(['vm_state' => 'SLEEP']);
            return response()->json($res->json(), $res->status());
        } catch (\Exception $e) {
            return response()->json(['ok' => false, 'error' => $e->getMessage()], 502);
        }
    }
}
