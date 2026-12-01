"""
CyyMuse Bridge — Mesin integrasi nyata ke muse.ai (berbasis logika MusangAPI / MuseEngine CDP).

Menggunakan Chromium/Chrome headless via CDP (cdp.py & engine.py) untuk:
- Validasi & rotasi sesi nyata (/api/session & VM wake)
- Pengecekan kuota/usage real-time langsung dari panel Settings -> Usage muse.ai
- Pengiriman pesan chat & tugas nyata ke muse.ai (tanpa respon dummy/hardcode)
"""
from __future__ import annotations

import os
import json
import time
import hashlib
import logging
import asyncio
import threading
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

from config import Config
from engine import (
    MuseEngine,
    MuseAuthError,
    MuseGenerationError,
    MuseProxyError,
    MuseSessionUnavailable,
)

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] cyymuse-bridge: %(message)s",
)
log = logging.getLogger("cyymuse-bridge")

# ---------------------------------------------------------------------------
# Config & Engine
# ---------------------------------------------------------------------------
BRIDGE_HOST = os.environ.get("CYYMUSE_BRIDGE_HOST", "127.0.0.1")
BRIDGE_PORT = int(os.environ.get("CYYMUSE_BRIDGE_PORT", "18620"))
BRIDGE_SECRET = os.environ.get("CYYMUSE_BRIDGE_SECRET", "")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
cfg = Config(
    base_dir=BASE_DIR,
    host=BRIDGE_HOST,
    port=BRIDGE_PORT,
    cdp_port=int(os.environ.get("CYYMUSE_CDP_PORT", "19220")),
    profile_root=os.path.join(os.path.expanduser("~"), "cyymuse-profiles"),
)
cfg.ensure_dirs()

engine = MuseEngine(cfg)
GEN_LOCK = threading.Lock()

# Cache sementara cookie hasil rotasi dari engine.cookie_sink
_ROTATED_CACHE: dict[str, dict] = {}


def _on_cookie_sink(account_id: str, cookies: dict, expires: dict):
    if account_id and cookies:
        _ROTATED_CACHE[account_id] = dict(cookies)


engine.cookie_sink = _on_cookie_sink

# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="CyyMuse Bridge (MusangAPI Engine)",
    description="Real CDP & HTTP bridge to muse.ai powered by MusangAPI engine",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def verify_bridge_secret(authorization: str = Header(None)):
    if not BRIDGE_SECRET:
        return
    if not authorization or authorization != f"Bearer {BRIDGE_SECRET}":
        raise HTTPException(status_code=401, detail="Invalid bridge secret")


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def parse_cookie_input(raw: str) -> dict[str, str]:
    """Parse cookie string dari berbagai format (JSON dict, Cookie header, atau raw hatch_sess)."""
    raw = (raw or "").strip()
    if not raw:
        return {}

    if raw.startswith("{") and raw.endswith("}"):
        try:
            d = json.loads(raw)
            if isinstance(d, dict):
                return {str(k): str(v) for k, v in d.items() if v}
        except Exception:
            pass

    cookies = {}
    if ";" in raw or "=" in raw:
        for part in raw.split(";"):
            part = part.strip()
            if "=" in part:
                k, v = part.split("=", 1)
                k = k.strip()
                v = v.strip().strip("'\"")
                if k and v:
                    cookies[k] = v

    if not cookies and raw:
        cookies["hatch_sess"] = raw

    return cookies


# ---------------------------------------------------------------------------
# Request / Response Models
# ---------------------------------------------------------------------------
class SessionValidateRequest(BaseModel):
    hatch_sess: str
    account_label: Optional[str] = None
    verify_browser: bool = False


class SessionValidateResponse(BaseModel):
    valid: bool
    identity: Optional[str] = None
    display_name: Optional[str] = None
    plan: Optional[str] = None
    vm_state: Optional[str] = None
    rotated_cookies: Optional[str] = None
    error: Optional[str] = None


class KeepaliveRequest(BaseModel):
    account_id: str
    hatch_sess: str


class KeepaliveResponse(BaseModel):
    alive: bool
    rotated_cookie: Optional[str] = None
    rotated_cookies: Optional[str] = None
    vm_state: Optional[str] = None
    error: Optional[str] = None


class QuotaRequest(BaseModel):
    account_id: str
    hatch_sess: str


class QuotaResponse(BaseModel):
    success: bool
    found: bool = False
    limit_used_pct: Optional[int | float] = None
    weekly_used_pct: Optional[int | float] = None
    weekly_reset: Optional[str] = None
    extra_used_pct: Optional[int | float] = None
    extra_left: Optional[str] = None
    plan: Optional[str] = None
    rotated_cookies: Optional[str] = None
    message: Optional[str] = None


class ChatRequest(BaseModel):
    account_id: str
    hatch_sess: str
    prompt: str
    timeout: int = 180


class ChatResponse(BaseModel):
    ok: bool
    reply: str
    rotated_cookies: Optional[str] = None
    error: Optional[str] = None


class RedeemRequest(BaseModel):
    account_id: str
    hatch_sess: str
    code: str


class BrowserOpenRequest(BaseModel):
    account_id: str
    hatch_sess: str
    url: str = "https://muse.ai/"
    wake_vm: bool = True


class BrowserInteractRequest(BaseModel):
    account_id: str
    action: str  # click, scroll, type, key, back, reload
    x: Optional[int] = None
    y: Optional[int] = None
    delta_y: Optional[int] = 0
    text: Optional[str] = None
    key: Optional[str] = None


# Live interactive CDP browser sessions per account (untuk tab Browser & VM)
_LIVE_BROWSERS: dict[str, dict] = {}
_LIVE_LOCK = threading.Lock()


class WakeVMRequest(BaseModel):
    account_id: str
    hatch_sess: str


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/healthz")
def healthz():
    return {
        "status": "ok",
        "service": "cyymuse-bridge",
        "engine": "MusangAPI CDP",
        "chromium": cfg.chromium,
        "browser_alive": engine.browser_alive(),
    }


@app.post(
    "/session/validate",
    response_model=SessionValidateResponse,
    dependencies=[Depends(verify_bridge_secret)],
)
async def validate_session(req: SessionValidateRequest):
    """Validasi token sesi muse.ai secara nyata (HTTP /api/session + optional CDP)."""
    cookies = parse_cookie_input(req.hatch_sess)
    sess_token = cookies.get("hatch_sess", "")
    if not sess_token:
        return SessionValidateResponse(valid=False, error="Cookie hatch_sess tidak ditemukan")

    def _run():
        try:
            res = engine.renew_session_http(cookies, wake_vm=False)
            merged = res.get("cookies") or cookies
            vm_id = res.get("vm_id") or ""
            identity = vm_id or ("muse_" + hashlib.sha256(sess_token.encode()).hexdigest()[:16])
            label = req.account_label or f"Muse-{identity[-4:]}"
            return SessionValidateResponse(
                valid=True,
                identity=identity,
                display_name=label,
                vm_state=res.get("vm_state"),
                rotated_cookies=json.dumps(merged) if merged else None,
            )
        except MuseAuthError as exc:
            return SessionValidateResponse(valid=False, error=str(exc))
        except MuseSessionUnavailable as exc:
            # /api/session HTTP 200 tetapi VM belum ter-assign; tetap sesi login valid!
            merged = exc.cookies or cookies
            identity = "muse_" + hashlib.sha256(sess_token.encode()).hexdigest()[:16]
            label = req.account_label or f"Muse-{identity[-4:]}"
            return SessionValidateResponse(
                valid=True,
                identity=identity,
                display_name=label,
                vm_state="unassigned",
                rotated_cookies=json.dumps(merged) if merged else None,
            )
        except Exception as exc:
            return SessionValidateResponse(valid=False, error=str(exc))

    return await asyncio.to_thread(_run)


@app.post(
    "/session/keepalive",
    response_model=KeepaliveResponse,
    dependencies=[Depends(verify_bridge_secret)],
)
async def keepalive(req: KeepaliveRequest):
    """Keepalive sesi & wake VM via muse.ai/api/session + rotasi cookie penuh."""
    cookies = parse_cookie_input(req.hatch_sess)
    if not cookies.get("hatch_sess"):
        return KeepaliveResponse(alive=False, error="Token hatch_sess kosong")

    def _run():
        try:
            res = engine.renew_session_http(cookies, wake_vm=True)
            merged = res.get("cookies") or cookies
            return KeepaliveResponse(
                alive=True,
                rotated_cookie=json.dumps(merged),
                rotated_cookies=json.dumps(merged),
                vm_state=res.get("vm_state") or "unknown",
            )
        except MuseSessionUnavailable as exc:
            merged = exc.cookies or cookies
            return KeepaliveResponse(
                alive=True,
                rotated_cookie=json.dumps(merged),
                rotated_cookies=json.dumps(merged),
                vm_state="unassigned",
            )
        except MuseAuthError as exc:
            return KeepaliveResponse(alive=False, error=str(exc))
        except Exception as exc:
            return KeepaliveResponse(alive=False, error=str(exc))

    return await asyncio.to_thread(_run)


@app.post(
    "/session/test",
    dependencies=[Depends(verify_bridge_secret)],
)
async def test_session_and_quota(req: KeepaliveRequest):
    """Buka muse.ai nyata di headless Chrome CDP: verifikasi login + baca kuota nyata."""
    cookies = parse_cookie_input(req.hatch_sess)
    if not cookies.get("hatch_sess"):
        raise HTTPException(400, "Akun tidak memiliki cookie hatch_sess")

    def _probe():
        with GEN_LOCK:
            try:
                engine.start()
                engine.refresh(cookies, account_id=req.account_id)
                live = engine.read_cookies()
                merged = {**cookies, **(live or {})}
                quota = None
                quota_error = None
                try:
                    quota = engine.quota(merged, account_id=req.account_id)
                except Exception as exc:
                    quota_error = str(exc)
                return {
                    "ok": True,
                    "status": "sehat",
                    "rotated_cookies": json.dumps(merged),
                    "quota": quota,
                    "quota_error": quota_error,
                }
            except MuseAuthError as exc:
                return {"ok": False, "status": "bermasalah", "error": str(exc)}
            except Exception as exc:
                return {"ok": False, "status": "bermasalah", "error": str(exc)}
            finally:
                engine._close_page()

    return await asyncio.to_thread(_probe)


@app.post(
    "/session/quota",
    response_model=QuotaResponse,
    dependencies=[Depends(verify_bridge_secret)],
)
async def check_quota(req: QuotaRequest):
    """Cek pemakaian kuota nyata dari panel Settings -> Usage di muse.ai via Chrome CDP (logika MusangAPI)."""
    cookies = parse_cookie_input(req.hatch_sess)
    if not cookies.get("hatch_sess"):
        raise HTTPException(400, "Cookie hatch_sess tidak ditemukan pada akun ini")

    def _probe():
        with GEN_LOCK:
            try:
                engine.start()
                q = engine.quota(cookies, account_id=req.account_id)
                if not q.get("found"):
                    raise MuseGenerationError("Panel Usage muse.ai terbuka namun persentase tidak terbaca")

                merged = {**cookies, **(_ROTATED_CACHE.pop(req.account_id, {}) or {})}
                weekly_pct = q.get("weekly_used_pct")
                extra_pct = q.get("extra_used_pct")
                used_pct = weekly_pct if weekly_pct is not None else extra_pct

                return QuotaResponse(
                    success=True,
                    found=True,
                    limit_used_pct=used_pct,
                    weekly_used_pct=weekly_pct,
                    weekly_reset=q.get("weekly_reset"),
                    extra_used_pct=extra_pct,
                    extra_left=q.get("extra_left"),
                    plan=q.get("plan"),
                    rotated_cookies=json.dumps(merged),
                    message=f"Usage nyata dari muse.ai: {used_pct}% ({q.get('plan') or 'Plan'})",
                )
            finally:
                engine._close_page()

    try:
        return await asyncio.to_thread(_probe)
    except MuseAuthError as exc:
        raise HTTPException(401, str(exc)) from exc
    except MuseGenerationError as exc:
        raise HTTPException(502, str(exc)) from exc
    except Exception as exc:
        log.exception("Quota probe failed")
        raise HTTPException(502, f"Gagal membaca kuota muse.ai: {exc}") from exc


@app.post(
    "/chat",
    response_model=ChatResponse,
    dependencies=[Depends(verify_bridge_secret)],
)
async def chat_with_muse(req: ChatRequest):
    """Kirim prompt nyata ke muse.ai via Chrome CDP (engine.chat) dan kembalikan jawaban asli AI Muse."""
    cookies = parse_cookie_input(req.hatch_sess)
    if not cookies.get("hatch_sess"):
        raise HTTPException(400, "Cookie hatch_sess tidak ditemukan")
    if not req.prompt.strip():
        raise HTTPException(400, "Prompt kosong")

    def _run_chat():
        with GEN_LOCK:
            try:
                engine.start()
                reply_text = engine.chat(
                    cookies,
                    req.prompt.strip(),
                    timeout=req.timeout,
                    account_id=req.account_id,
                )
                live = engine.read_cookies()
                merged = {**cookies, **(_ROTATED_CACHE.pop(req.account_id, {}) or {}), **(live or {})}
                return ChatResponse(
                    ok=True,
                    reply=reply_text,
                    rotated_cookies=json.dumps(merged),
                )
            except MuseGenerationError:
                try:
                    engine.reset_thread()
                except Exception:
                    pass
                raise
            finally:
                engine._close_page()

    try:
        return await asyncio.to_thread(_run_chat)
    except MuseAuthError as exc:
        raise HTTPException(401, str(exc)) from exc
    except MuseGenerationError as exc:
        raise HTTPException(502, str(exc)) from exc
    except Exception as exc:
        log.exception("Chat execution failed")
        raise HTTPException(502, f"Gagal berkomunikasi dengan muse.ai: {exc}") from exc


@app.post("/vm/wake", dependencies=[Depends(verify_bridge_secret)])
async def wake_vm(req: WakeVMRequest):
    cookies = parse_cookie_input(req.hatch_sess)

    def _wake():
        try:
            res = engine.renew_session_http(cookies, wake_vm=True)
            return {
                "success": True,
                "vm_state": res.get("vm_state"),
                "wake_ok": res.get("wake_ok"),
                "rotated_cookies": json.dumps(res.get("cookies") or cookies),
            }
        except MuseAuthError as exc:
            raise HTTPException(401, str(exc)) from exc
        except Exception as exc:
            raise HTTPException(502, str(exc)) from exc

    return await asyncio.to_thread(_wake)


# ---------------------------------------------------------------------------
# Redeem Invitation Code (6 karakter) di muse.ai via Chrome CDP
# ---------------------------------------------------------------------------
@app.post("/session/redeem", dependencies=[Depends(verify_bridge_secret)])
async def redeem_code(req: RedeemRequest):
    """Buka Settings -> Redeem invitation code di muse.ai, masukkan 6 karakter kode, lalu Confirm."""
    cookies = parse_cookie_input(req.hatch_sess)
    code = (req.code or "").strip().upper()
    if len(code) != 6:
        raise HTTPException(400, "Kode undangan/redeem harus 6 karakter")
    if not cookies.get("hatch_sess"):
        raise HTTPException(400, "Cookie hatch_sess tidak ditemukan")

    def _redeem():
        with GEN_LOCK:
            try:
                engine.start()
                engine.ensure_page(cookies, account_id=req.account_id)
                engine._quota_click(engine._QUOTA_SETTINGS_JS, "Tombol Settings tidak ditemukan")
                engine._quota_click(engine._QUOTA_MENU_JS, "Item menu Settings tidak ditemukan")
                time.sleep(0.5)

                # Cari tombol "Redeem invitation code" di dalam dialog Settings
                redeem_btn_js = r"""(() => {
                    const visible = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
                    const dlg = [...document.querySelectorAll('[role=dialog],[aria-modal=true]')].find(visible);
                    if (!dlg) return null;
                    const candidates = [...dlg.querySelectorAll('button,[role=button],div,span')].filter(visible);
                    const btn = candidates.find(e => /redeem\s+invitation\s+code/i.test((e.textContent || '').trim()));
                    if (!btn) return null;
                    const r = btn.getBoundingClientRect();
                    return JSON.stringify({x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2)});
                })()"""
                engine._quota_click(redeem_btn_js, "Menu 'Redeem invitation code' tidak ditemukan (mungkin sudah pernah redeem atau di luar jendela 48 jam)", timeout=6.0)
                time.sleep(0.6)

                # Isi 6 kotak input atau input utama di dialog Redeem a code
                fill_js = r"""((code) => {
                    const visible = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
                    const dialogs = [...document.querySelectorAll('[role=dialog],[aria-modal=true]')].filter(visible);
                    const dlg = dialogs[dialogs.length - 1] || document.body;
                    const inputs = [...dlg.querySelectorAll('input')].filter(visible);
                    if (inputs.length === 0) return {ok: false, reason: 'no_inputs'};
                    const setNative = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
                    if (inputs.length >= 6) {
                        for (let i = 0; i < 6; i++) {
                            inputs[i].focus();
                            setNative.call(inputs[i], code[i] || '');
                            inputs[i].dispatchEvent(new Event('input', {bubbles: true}));
                            inputs[i].dispatchEvent(new Event('change', {bubbles: true}));
                        }
                    } else {
                        inputs[0].focus();
                        setNative.call(inputs[0], code);
                        inputs[0].dispatchEvent(new Event('input', {bubbles: true}));
                        inputs[0].dispatchEvent(new Event('change', {bubbles: true}));
                    }
                    return {ok: true, count: inputs.length};
                })(%s)""" % json.dumps(code)

                res_fill = engine.page.js(fill_js)
                if not isinstance(res_fill, dict) or not res_fill.get("ok"):
                    raise MuseGenerationError("Kotak input kode redeem tidak ditemukan di dialog muse.ai")

                time.sleep(0.4)

                # Klik tombol Confirm
                confirm_js = r"""(() => {
                    const visible = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
                    const dialogs = [...document.querySelectorAll('[role=dialog],[aria-modal=true]')].filter(visible);
                    const dlg = dialogs[dialogs.length - 1] || document.body;
                    const btn = [...dlg.querySelectorAll('button')].find(b => visible(b) && /^confirm$/i.test((b.textContent || '').trim()));
                    if (!btn) return null;
                    const disabled = btn.disabled || btn.getAttribute('aria-disabled') === 'true';
                    const r = btn.getBoundingClientRect();
                    return JSON.stringify({x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), disabled});
                })()"""
                raw_confirm = engine.page.js(confirm_js)
                if not raw_confirm:
                    raise MuseGenerationError("Tombol Confirm tidak ditemukan")
                c_pt = json.loads(raw_confirm)
                if c_pt.get("disabled"):
                    raise MuseGenerationError("Tombol Confirm masih nonaktif — periksa format 6 karakter kode")
                engine._click_point(c_pt["x"], c_pt["y"])
                time.sleep(2.5)

                # Baca pesan hasil (error atau sukses) dari halaman
                after_text = engine.page.js(r"""(() => {
                    const dialogs = [...document.querySelectorAll('[role=dialog],[aria-modal=true]')];
                    const last = dialogs[dialogs.length - 1];
                    return last ? (last.innerText || '') : (document.body.innerText || '').slice(-600);
                })()""") or ""

                # Baca ulang kuota nyata setelah redeem
                q = {}
                try:
                    q = engine.quota(cookies, account_id=req.account_id)
                except Exception:
                    pass

                live = engine.read_cookies()
                merged = {**cookies, **(_ROTATED_CACHE.pop(req.account_id, {}) or {}), **(live or {})}
                return {
                    "ok": True,
                    "message": "Permintaan redeem telah dikirim ke muse.ai",
                    "dialog_text": after_text[:400],
                    "quota": q,
                    "rotated_cookies": json.dumps(merged),
                }
            finally:
                engine._close_page()

    try:
        return await asyncio.to_thread(_redeem)
    except MuseAuthError as exc:
        raise HTTPException(401, str(exc)) from exc
    except MuseGenerationError as exc:
        raise HTTPException(400, str(exc)) from exc
    except Exception as exc:
        raise HTTPException(502, f"Gagal redeem kode: {exc}") from exc


# ---------------------------------------------------------------------------
# Live Chrome Browser & VM Control per Muse
# ---------------------------------------------------------------------------
def _capture_live_frame(page) -> dict:
    shot = page.send("Page.captureScreenshot", {"format": "jpeg", "quality": 80})
    b64 = shot.get("result", {}).get("data", "")
    info = page.js("({url: window.location.href, title: document.title || ''})") or {}
    return {
        "screenshot_b64": b64,
        "url": info.get("url", ""),
        "title": info.get("title", ""),
    }


def _close_live_session(account_id: str):
    sess = _LIVE_BROWSERS.pop(account_id, None)
    if not sess:
        return
    try:
        sess["page"].close()
    except Exception:
        pass
    if sess.get("ctx_id") and engine.browser:
        try:
            engine.browser.send("Target.disposeBrowserContext", {"browserContextId": sess["ctx_id"]})
        except Exception:
            pass


@app.post("/browser/status", dependencies=[Depends(verify_bridge_secret)])
async def browser_status(req: KeepaliveRequest):
    """Cek status VM nyata dari muse.ai (/api/session) dan status tab browser live."""
    cookies = parse_cookie_input(req.hatch_sess)

    def _check():
        vm_state = "UNKNOWN"
        vm_id = None
        session_ok = False
        err = None
        try:
            res = engine.renew_session_http(cookies, wake_vm=False)
            vm_state = res.get("vm_state") or "RUNNING"
            vm_id = res.get("vm_id")
            session_ok = True
        except MuseSessionUnavailable as exc:
            vm_state = "SLEEP"
            session_ok = True
        except MuseAuthError as exc:
            vm_state = "EXPIRED"
            err = str(exc)
        except Exception as exc:
            err = str(exc)

        with _LIVE_LOCK:
            live = _LIVE_BROWSERS.get(req.account_id)
            browser_open = live is not None
            current_url = live.get("url", "") if live else ""

        return {
            "ok": session_ok,
            "vm_state": vm_state,
            "vm_id": vm_id,
            "browser_open": browser_open,
            "current_url": current_url,
            "error": err,
        }

    return await asyncio.to_thread(_check)


@app.post("/browser/open", dependencies=[Depends(verify_bridge_secret)])
async def browser_open(req: BrowserOpenRequest):
    """Nyalakan VM (opsional), buka tab Chrome CDP terisolasi untuk Muse tertentu, dan buka URL."""
    cookies = parse_cookie_input(req.hatch_sess)
    if not cookies.get("hatch_sess"):
        raise HTTPException(400, "Cookie hatch_sess tidak ditemukan")
    url = (req.url or "https://muse.ai/").strip()
    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    def _open():
        vm_state = "RUNNING"
        if req.wake_vm:
            try:
                res = engine.renew_session_http(cookies, wake_vm=True)
                vm_state = res.get("vm_state") or "RUNNING"
                if res.get("cookies"):
                    cookies.update(res["cookies"])
            except MuseSessionUnavailable:
                vm_state = "SLEEP"
            except MuseAuthError as exc:
                raise exc
            except Exception:
                pass

        with _LIVE_LOCK:
            engine.start()
            _close_live_session(req.account_id)

            res_ctx = engine.browser.send("Target.createBrowserContext")
            ctx_id = res_ctx.get("result", {}).get("browserContextId")
            t_res = engine.browser.send("Target.createTarget", {
                "url": "about:blank",
                "browserContextId": ctx_id,
            })
            target_id = t_res.get("result", {}).get("targetId")
            from cdp import CDP
            ws_url = f"ws://127.0.0.1:{cfg.cdp_port}/devtools/page/{target_id}"
            page = CDP(ws_url, timeout=60)
            page.target_id = target_id
            page.send("Page.enable")
            page.send("Network.enable")
            page.send("Runtime.enable")
            page.send("Emulation.setDeviceMetricsOverride", {
                "width": 1280, "height": 760, "deviceScaleFactor": 1, "mobile": False
            })
            engine._apply_cookies(page, cookies)
            page.send("Page.navigate", {"url": url})
            time.sleep(2.5)

            frame = _capture_live_frame(page)
            _LIVE_BROWSERS[req.account_id] = {
                "page": page,
                "ctx_id": ctx_id,
                "target_id": target_id,
                "url": frame["url"] or url,
                "cookies": cookies,
            }
            return {
                "ok": True,
                "vm_state": vm_state,
                "browser_open": True,
                **frame,
            }

    try:
        return await asyncio.to_thread(_open)
    except MuseAuthError as exc:
        raise HTTPException(401, str(exc)) from exc
    except Exception as exc:
        log.exception("Failed opening live browser")
        raise HTTPException(502, f"Gagal membuka browser: {exc}") from exc


@app.post("/browser/navigate", dependencies=[Depends(verify_bridge_secret)])
async def browser_navigate(req: BrowserOpenRequest):
    url = (req.url or "https://muse.ai/").strip()
    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    with _LIVE_LOCK:
        sess = _LIVE_BROWSERS.get(req.account_id)

    if not sess:
        return await browser_open(req)

    def _nav():
        with _LIVE_LOCK:
            s = _LIVE_BROWSERS.get(req.account_id)
            if not s:
                raise HTTPException(404, "Sesi browser belum aktif")
            page = s["page"]
            page.send("Page.navigate", {"url": url})
            time.sleep(2.0)
            frame = _capture_live_frame(page)
            s["url"] = frame["url"] or url
            return {"ok": True, "browser_open": True, **frame}

    return await asyncio.to_thread(_nav)


@app.post("/browser/screenshot", dependencies=[Depends(verify_bridge_secret)])
async def browser_screenshot(req: KeepaliveRequest):
    def _snap():
        with _LIVE_LOCK:
            s = _LIVE_BROWSERS.get(req.account_id)
            if not s:
                return {"ok": False, "browser_open": False}
            frame = _capture_live_frame(s["page"])
            s["url"] = frame["url"]
            return {"ok": True, "browser_open": True, **frame}

    return await asyncio.to_thread(_snap)


@app.post("/browser/interact", dependencies=[Depends(verify_bridge_secret)])
async def browser_interact(req: BrowserInteractRequest):
    def _act():
        with _LIVE_LOCK:
            s = _LIVE_BROWSERS.get(req.account_id)
            if not s:
                raise HTTPException(404, "Browser belum dibuka untuk Muse ini")
            page = s["page"]
            act = req.action
            if act == "click" and req.x is not None and req.y is not None:
                for typ in ("mousePressed", "mouseReleased"):
                    page.send("Input.dispatchMouseEvent", {
                        "type": typ, "x": int(req.x), "y": int(req.y),
                        "button": "left", "clickCount": 1
                    })
                time.sleep(0.5)
            elif act == "scroll":
                dy = int(req.delta_y or 300)
                page.js(f"window.scrollBy(0, {dy})")
                time.sleep(0.2)
            elif act == "type" and req.text:
                page.send("Input.insertText", {"text": req.text})
                time.sleep(0.2)
            elif act == "key" and req.key:
                vk = 13 if req.key == "Enter" else (8 if req.key == "Backspace" else 0)
                for typ in ("keyDown", "keyUp"):
                    page.send("Input.dispatchKeyEvent", {
                        "type": typ, "key": req.key, "code": req.key,
                        "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk
                    })
                time.sleep(0.4)
            elif act == "back":
                page.js("history.back()")
                time.sleep(0.8)
            elif act == "reload":
                page.send("Page.reload", {})
                time.sleep(1.5)

            frame = _capture_live_frame(page)
            s["url"] = frame["url"]
            return {"ok": True, "browser_open": True, **frame}

    return await asyncio.to_thread(_act)


@app.post("/browser/takeover", dependencies=[Depends(verify_bridge_secret)])
async def browser_takeover(req: BrowserOpenRequest):
    """Ambil Alih: buka jendela Google Chrome nyata di desktop pengguna dengan profil/cookie akun ini."""
    cookies = parse_cookie_input(req.hatch_sess)
    import subprocess
    with _LIVE_LOCK:
        s = _LIVE_BROWSERS.get(req.account_id)
        target_url = (s.get("url") if s else None) or req.url or "https://muse.ai/"

    def _launch():
        # Buka Chrome terlihat (non-headless) dengan debugging port terpisah agar cookie bisa langsung disuntikkan
        takeover_port = 19230
        takeover_dir = os.path.join(cfg.profile_root, f"takeover-{req.account_id[:8]}")
        os.makedirs(takeover_dir, exist_ok=True)
        args = [
            cfg.chromium,
            f"--remote-debugging-port={takeover_port}",
            "--remote-allow-origins=*",
            f"--user-data-dir={takeover_dir}",
            "--new-window",
            target_url,
        ]
        subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        from cdp import CDP, http_json
        for _ in range(20):
            try:
                pages = http_json(f"http://127.0.0.1:{takeover_port}/json/list", timeout=1)
                if isinstance(pages, list):
                    p_info = next((p for p in pages if p.get("type") == "page" and p.get("webSocketDebuggerUrl")), None)
                    if p_info:
                        c = CDP(p_info["webSocketDebuggerUrl"], timeout=15)
                        c.send("Network.enable")
                        engine._apply_cookies(c, cookies)
                        c.send("Page.navigate", {"url": target_url})
                        c.close()
                        break
            except Exception:
                time.sleep(0.4)
        return {"ok": True, "message": f"Chrome desktop dibuka pada {target_url} (sudah login sebagai akun Muse ini)"}

    return await asyncio.to_thread(_launch)


@app.post("/browser/stop", dependencies=[Depends(verify_bridge_secret)])
async def browser_stop(req: KeepaliveRequest):
    """Matikan sesi browser live untuk akun Muse ini."""
    def _stop():
        with _LIVE_LOCK:
            _close_live_session(req.account_id)
        return {"ok": True, "browser_open": False, "vm_state": "SLEEP"}

    return await asyncio.to_thread(_stop)


if __name__ == "__main__":
    log.info("CyyMuse Bridge (MusangAPI CDP Engine) starting on %s:%s", BRIDGE_HOST, BRIDGE_PORT)
    uvicorn.run(app, host=BRIDGE_HOST, port=BRIDGE_PORT, log_level="info")
