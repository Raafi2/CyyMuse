<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class AccountController extends Controller
{
    public function index(Request $request)
    {
        $query = Account::query();

        if ($status = $request->query('auth_status')) {
            $query->where('auth_status', $status);
        } else {
            $query->where('auth_status', '!=', 'terputus');
        }
        if ($health = $request->query('health_status')) {
            $query->where('health_status', $health);
        }

        return response()->json([
            'data' => $query->orderBy('display_name')->get(),
        ]);
    }

    public function show(Account $account)
    {
        return response()->json(['data' => $account->load('browserSession')]);
    }

    public function connect(Request $request)
    {
        $request->validate([
            'session_token' => 'required|string',
            'label' => 'nullable|string|max:50',
            'muse_joined_at' => 'nullable|date',
        ]);

        // Validasi token lewat bridge
        $bridgeUrl = config('services.bridge.url', 'http://127.0.0.1:18620');
        $bridgeSecret = config('services.bridge.secret', '');

        try {
            $response = Http::withToken($bridgeSecret)
                ->post("$bridgeUrl/session/validate", [
                    'hatch_sess' => $request->session_token,
                    'account_label' => $request->label,
                ]);

            $result = $response->json();
        } catch (\Exception $e) {
            return response()->json(['error' => 'Bridge tidak dapat dihubungi: ' . $e->getMessage()], 502);
        }

        if (!($result['valid'] ?? false)) {
            return response()->json(['error' => 'Token sesi tidak valid: ' . ($result['error'] ?? 'unknown')], 422);
        }

        $storedPayload = !empty($result['rotated_cookies']) ? $result['rotated_cookies'] : $request->session_token;
        $fingerprint = substr($request->session_token, -4);

        // Cek duplikat identity
        $identityKey = !empty($result['identity']) ? $result['identity'] : ('muse_' . substr(hash('sha256', $request->session_token), 0, 16));
        $existing = Account::where('identity_key', $identityKey)->first();
        if ($existing) {
            // Update token existing
            $existing->update([
                'session_token_enc' => encrypt($storedPayload),
                'token_fingerprint' => $fingerprint,
                'auth_status' => 'terhubung',
                'health_status' => 'sehat',
                'display_name' => $request->label ?: $existing->display_name,
            ]);
            return response()->json(['data' => $existing, 'updated' => true]);
        }

        // Enkripsi token
        $encryptedToken = encrypt($storedPayload);

        $account = Account::create([
            'identity_key' => $identityKey,
            'display_name' => $result['display_name'] ?? $request->label ?? 'Muse',
            'plan' => $result['plan'] ?? 'Free',
            'session_token_enc' => $encryptedToken,
            'token_fingerprint' => $fingerprint,
            'auth_status' => 'terhubung',
            'health_status' => 'sehat',
            'connected_at' => now(),
            'muse_joined_at' => $request->muse_joined_at,
        ]);

        AuditLog::create([
            'actor' => 'owner',
            'action' => 'sambung_token',
            'subject' => $account->id,
            'detail' => ['display_name' => $account->display_name],
        ]);

        return response()->json(['data' => $account], 201);
    }

    /**
     * Endpoint untuk import langsung dari Chrome Extension (GemuseAPI Cookie Import)
     */
    public function extensionImport(Request $request)
    {
        $cookies = $request->input('cookies', []);
        $sessToken = $cookies['hatch_sess'] ?? null;

        if (!$sessToken) {
            return response()->json(['detail' => 'Cookie hatch_sess tidak ditemukan dalam browser'], 400);
        }

        $label = $request->input('label') ?: 'Muse-' . substr(hash('sha256', $sessToken), 0, 4);
        $identityKey = 'muse_' . substr(hash('sha256', $sessToken), 0, 16);
        $cookiePayload = json_encode($cookies);
        $fingerprint = substr($sessToken, -4);

        $account = Account::updateOrCreate(
            ['identity_key' => $identityKey],
            [
                'display_name' => $label,
                'plan' => 'Free',
                'session_token_enc' => encrypt($cookiePayload),
                'token_fingerprint' => $fingerprint,
                'auth_status' => 'terhubung',
                'health_status' => 'sehat',
                'connected_at' => now(),
            ]
        );

        AuditLog::create([
            'actor' => 'owner',
            'action' => 'sambung_token_extension',
            'subject' => $account->id,
            'detail' => ['display_name' => $account->display_name],
        ]);

        return response()->json([
            'added' => [
                [
                    'id' => $account->id,
                    'label' => $account->display_name,
                    'cookie_count' => count($cookies),
                    'expires_at' => $request->input('expires.hatch_sess'),
                ]
            ]
        ]);
    }

    public function disconnect(Account $account)
    {
        $name = $account->display_name;
        $id = $account->id;

        $account->update([
            'session_token_enc' => null,
            'token_fingerprint' => null,
            'auth_status' => 'terputus',
            'online_status' => 'offline',
        ]);
        $account->delete();

        AuditLog::create([
            'actor' => 'owner',
            'action' => 'putus_token',
            'subject' => $id,
            'detail' => ['display_name' => $name],
        ]);

        return response()->json(['ok' => true]);
    }

    public function setManager(Account $account)
    {
        // Hanya satu manager pada satu waktu
        Account::where('role', 'manager')->update(['role' => 'member']);
        $account->update(['role' => 'manager']);

        AuditLog::create([
            'actor' => 'owner',
            'action' => 'ganti_manager',
            'subject' => $account->id,
            'detail' => ['display_name' => $account->display_name],
        ]);

        return response()->json(['data' => $account->fresh()]);
    }

    public function test(Account $account)
    {
        set_time_limit(180);
        $bridgeUrl = config('services.bridge.url', 'http://127.0.0.1:18620');
        $bridgeSecret = config('services.bridge.secret', '');

        if (!$account->session_token_enc) {
            return response()->json(['status' => 'bermasalah', 'error' => 'Akun belum memiliki token sesi'], 400);
        }

        try {
            $token = decrypt($account->session_token_enc);
            $response = Http::withToken($bridgeSecret)
                ->timeout(90)
                ->post("$bridgeUrl/session/test", [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                ]);

            $result = $response->json();

            if ($result['ok'] ?? false) {
                $updates = [
                    'health_status' => 'sehat',
                    'auth_status' => 'terhubung',
                    'last_keepalive_at' => now(),
                ];
                if (!empty($result['rotated_cookies'])) {
                    $updates['session_token_enc'] = encrypt($result['rotated_cookies']);
                }
                if (!empty($result['quota']['found'])) {
                    $q = $result['quota'];
                    $pct = $q['weekly_used_pct'] ?? $q['extra_used_pct'] ?? null;
                    if ($pct !== null) {
                        $updates['limit_used_pct'] = (int) round($pct);
                    }
                    if (!empty($q['plan'])) {
                        $updates['plan'] = $q['plan'];
                    }
                }
                $account->update($updates);

                return response()->json([
                    'status' => 'sehat',
                    'data' => $account->fresh(),
                    'quota' => $result['quota'] ?? null,
                    'quota_error' => $result['quota_error'] ?? null,
                ]);
            }

            $account->update(['health_status' => 'bermasalah']);
            return response()->json([
                'status' => 'bermasalah',
                'error' => $result['error'] ?? $response->body(),
            ]);
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * Cek pemakaian kuota nyata langsung dari muse.ai via Bridge CDP (logika MusangAPI).
     */
    public function syncQuota(Account $account)
    {
        set_time_limit(180);
        if (!$account->session_token_enc) {
            return response()->json(['error' => 'Akun tidak memiliki cookie/token sesi'], 400);
        }

        $bridgeUrl = config('services.bridge.url', 'http://127.0.0.1:18620');
        $bridgeSecret = config('services.bridge.secret', '');

        try {
            $token = decrypt($account->session_token_enc);
            $response = Http::withToken($bridgeSecret)
                ->timeout(90)
                ->post("$bridgeUrl/session/quota", [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                ]);

            if (!$response->successful()) {
                $err = $response->json('detail') ?? $response->json('error') ?? $response->body();
                if ($response->status() === 401) {
                    $account->update([
                        'auth_status' => 'token_kedaluwarsa',
                        'health_status' => 'bermasalah',
                    ]);
                }
                return response()->json([
                    'success' => false,
                    'error' => "Cek usage gagal: $err",
                ], $response->status());
            }

            $result = $response->json();
            if (!($result['found'] ?? false)) {
                return response()->json([
                    'success' => false,
                    'error' => $result['message'] ?? 'Panel Usage muse.ai tidak terbaca',
                ], 502);
            }

            $pct = $result['limit_used_pct'];
            $updates = [
                'limit_used_pct' => $pct !== null ? (int) round($pct) : null,
                'plan' => $result['plan'] ?? $account->plan,
                'weekly_reset_label' => $result['weekly_reset'] ?? $account->weekly_reset_label,
                'extra_left' => $result['extra_left'] ?? $account->extra_left,
                'health_status' => 'sehat',
                'auth_status' => 'terhubung',
                'last_keepalive_at' => now(),
            ];
            if (!empty($result['extra_left'])) {
                $updates['redeem_status'] = 'sudah';
            }
            if (!empty($result['rotated_cookies'])) {
                $updates['session_token_enc'] = encrypt($result['rotated_cookies']);
            }
            $account->update($updates);

            AuditLog::create([
                'actor' => 'owner',
                'action' => 'cek_usage_nyata',
                'subject' => $account->id,
                'detail' => [
                    'limit_used_pct' => $account->limit_used_pct,
                    'plan' => $account->plan,
                    'weekly_reset' => $result['weekly_reset'] ?? null,
                ],
            ]);

            return response()->json([
                'success' => true,
                'data' => $account->fresh(),
                'quota' => $result,
                'message' => $result['message'] ?? "Usage {$account->display_name}: {$account->limit_used_pct}%",
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'error' => 'Gagal menghubungi bridge untuk cek usage: ' . $e->getMessage(),
            ], 502);
        }
    }

    public function syncAllQuota()
    {
        $accounts = Account::where('auth_status', 'terhubung')->get();
        $results = [];
        $updated = 0;

        foreach ($accounts as $account) {
            $resp = $this->syncQuota($account);
            $status = $resp->getStatusCode();
            $payload = $resp->getData(true);
            if ($status >= 200 && $status < 300 && ($payload['success'] ?? false)) {
                $updated++;
                $results[] = [
                    'id' => $account->id,
                    'display_name' => $account->display_name,
                    'ok' => true,
                    'limit_used_pct' => $payload['data']['limit_used_pct'] ?? null,
                    'plan' => $payload['data']['plan'] ?? null,
                ];
            } else {
                $results[] = [
                    'id' => $account->id,
                    'display_name' => $account->display_name,
                    'ok' => false,
                    'error' => $payload['error'] ?? 'Gagal',
                ];
            }
        }

        return response()->json([
            'success' => $updated > 0 || $accounts->isEmpty(),
            'updated_count' => $updated,
            'total_checked' => $accounts->count(),
            'results' => $results,
        ]);
    }

    /**
     * Masukkan kode redeem / undangan 6 karakter ke muse.ai via Bridge CDP.
     */
    public function redeem(Account $account, Request $request)
    {
        set_time_limit(180);
        $request->validate([
            'code' => 'required|string|size:6',
        ]);

        if (!$account->session_token_enc) {
            return response()->json(['error' => 'Akun belum memiliki token sesi'], 400);
        }

        $bridgeUrl = config('services.bridge.url', 'http://127.0.0.1:18620');
        $bridgeSecret = config('services.bridge.secret', '');
        $code = strtoupper(trim($request->code));

        try {
            $token = decrypt($account->session_token_enc);
            $response = Http::withToken($bridgeSecret)
                ->timeout(120)
                ->post("$bridgeUrl/session/redeem", [
                    'account_id' => $account->id,
                    'hatch_sess' => $token,
                    'code' => $code,
                ]);

            $result = $response->json();
            if (!$response->successful()) {
                $err = $result['detail'] ?? $result['error'] ?? $response->body();
                return response()->json(['success' => false, 'error' => $err], $response->status());
            }

            $updates = [];
            if (!empty($result['rotated_cookies'])) {
                $updates['session_token_enc'] = encrypt($result['rotated_cookies']);
            }
            if (!empty($result['quota']['extra_left'])) {
                $updates['extra_left'] = $result['quota']['extra_left'];
                $updates['redeem_status'] = 'sudah';
            }
            if (!empty($updates)) {
                $account->update($updates);
            }

            AuditLog::create([
                'actor' => 'owner',
                'action' => 'redeem_kode',
                'subject' => $account->id,
                'detail' => ['code' => $code, 'dialog' => $result['dialog_text'] ?? null],
            ]);

            return response()->json([
                'success' => true,
                'data' => $account->fresh(),
                'dialog_text' => $result['dialog_text'] ?? '',
                'message' => $result['message'] ?? 'Redeem diproses.',
            ]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'error' => $e->getMessage()], 502);
        }
    }

    public function poolStatus()
    {
        return response()->json([
            'pool' => [
                'connected' => Account::where('auth_status', 'terhubung')->count(),
                'healthy' => Account::healthy()->count(),
                'at_limit' => Account::where('limit_used_pct', '>=', 90)->count(),
                'disconnected' => Account::where('auth_status', 'terputus')->count(),
            ],
        ]);
    }
}
