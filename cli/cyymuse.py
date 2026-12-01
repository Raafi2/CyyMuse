"""
CyyMuse CLI — Dashboard command-line tool

Usage:
    cyymuse status          Tampilkan status pool akun & tugas
    cyymuse accounts        Daftar semua akun Muse
    cyymuse tasks           Daftar tugas aktif
    cyymuse health          Cek kesehatan bridge & backend
    cyymuse logs            Tampilkan log aktivitas terakhir
"""
from __future__ import annotations

import sys
import json
import argparse
from datetime import datetime

try:
    import requests
except ImportError:
    print("ERROR: 'requests' belum terinstal. Jalankan: pip install requests")
    sys.exit(1)


# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
DEFAULT_BACKEND = "http://127.0.0.1:8000"
DEFAULT_BRIDGE = "http://127.0.0.1:18620"


def get_config():
    import os
    return {
        "backend_url": os.environ.get("CYYMUSE_BACKEND_URL", DEFAULT_BACKEND),
        "bridge_url": os.environ.get("CYYMUSE_BRIDGE_URL", DEFAULT_BRIDGE),
        "api_key": os.environ.get("CYYMUSE_API_KEY", ""),
    }


# ---------------------------------------------------------------------------
# Display helpers
# ---------------------------------------------------------------------------
class C:
    """ANSI colors"""
    RESET = "\033[0m"
    BOLD = "\033[1m"
    DIM = "\033[2m"
    GREEN = "\033[32m"
    YELLOW = "\033[33m"
    RED = "\033[31m"
    BLUE = "\033[34m"
    CYAN = "\033[36m"
    MAGENTA = "\033[35m"


def header(text: str):
    print(f"\n{C.BOLD}{C.CYAN}{'─' * 50}{C.RESET}")
    print(f"{C.BOLD}{C.CYAN}  {text}{C.RESET}")
    print(f"{C.BOLD}{C.CYAN}{'─' * 50}{C.RESET}")


def status_color(status: str) -> str:
    colors = {
        "sehat": C.GREEN, "terhubung": C.GREEN, "online": C.GREEN,
        "dikerjakan": C.BLUE, "antre": C.YELLOW,
        "bermasalah": C.RED, "terputus": C.RED, "gagal": C.RED,
        "token_kedaluwarsa": C.RED,
        "idle": C.DIM, "offline": C.DIM,
    }
    return colors.get(status, C.RESET)


def badge(status: str) -> str:
    icons = {
        "sehat": "●", "terhubung": "●", "online": "●",
        "bermasalah": "▲", "terputus": "○", "gagal": "✕",
        "dikerjakan": "◆", "antre": "◇", "selesai": "✓",
    }
    icon = icons.get(status, "?")
    color = status_color(status)
    return f"{color}{icon} {status}{C.RESET}"


# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------
def cmd_status(cfg: dict):
    """Tampilkan ringkasan status pool."""
    header("CyyMuse — Pool Status")

    # Backend health
    try:
        r = requests.get(f"{cfg['backend_url']}/api/health", timeout=5,
                         headers={"Authorization": f"Bearer {cfg['api_key']}"})
        data = r.json()
        print(f"\n  {C.BOLD}Backend:{C.RESET}  {C.GREEN}● Online{C.RESET}")
    except Exception:
        print(f"\n  {C.BOLD}Backend:{C.RESET}  {C.RED}○ Offline{C.RESET}")
        data = {}

    # Bridge health
    try:
        r = requests.get(f"{cfg['bridge_url']}/healthz", timeout=5)
        print(f"  {C.BOLD}Bridge:{C.RESET}   {C.GREEN}● Online{C.RESET}")
    except Exception:
        print(f"  {C.BOLD}Bridge:{C.RESET}   {C.RED}○ Offline{C.RESET}")

    # Pool summary
    pool = data.get("pool", {})
    print(f"\n  {C.BOLD}Akun:{C.RESET}")
    print(f"    Terhubung:  {pool.get('connected', '?')}")
    print(f"    Sehat:      {pool.get('healthy', '?')}")
    print(f"    Limit:      {pool.get('at_limit', '?')}")
    print(f"    Terputus:   {pool.get('disconnected', '?')}")

    tasks = data.get("tasks", {})
    print(f"\n  {C.BOLD}Tugas:{C.RESET}")
    print(f"    Dikerjakan: {tasks.get('working', '?')}")
    print(f"    Antre:      {tasks.get('queued', '?')}")
    print(f"    Selesai:    {tasks.get('completed_today', '?')}")
    print()


def cmd_accounts(cfg: dict):
    """Daftar semua akun."""
    header("CyyMuse — Daftar Akun")
    try:
        r = requests.get(f"{cfg['backend_url']}/api/accounts", timeout=10,
                         headers={"Authorization": f"Bearer {cfg['api_key']}"})
        accounts = r.json().get("data", [])
        if not accounts:
            print(f"\n  {C.DIM}Belum ada akun tersambung.{C.RESET}\n")
            return

        # Table header
        print(f"\n  {'Nama':<20} {'Status':<18} {'Limit':<10} {'Peran':<10} {'Terakhir Aktif':<20}")
        print(f"  {'─' * 78}")
        for a in accounts:
            name = str(a.get("display_name") or "?")[:18]
            status = badge(str(a.get("auth_status") or "?"))
            limit_val = a.get("limit_used_pct")
            limit = f"{limit_val}%" if limit_val is not None else "-%"
            role = str(a.get("role") or "member")
            if role == "manager":
                role = f"{C.MAGENTA}manager{C.RESET}"
            last = str(a.get("last_used_at") or "-")[:19]
            print(f"  {name:<20} {status:<28} {limit:<10} {role:<20} {last:<20}")
        print()
    except Exception as e:
        print(f"\n  {C.RED}Error: {e}{C.RESET}\n")


def cmd_tasks(cfg: dict):
    """Daftar tugas aktif."""
    header("CyyMuse — Tugas Aktif")
    try:
        r = requests.get(f"{cfg['backend_url']}/api/tasks?status=active", timeout=10,
                         headers={"Authorization": f"Bearer {cfg['api_key']}"})
        tasks = r.json().get("data", [])
        if not tasks:
            print(f"\n  {C.DIM}Tidak ada tugas aktif.{C.RESET}\n")
            return

        for t in tasks:
            status = badge(t.get("status", "?"))
            print(f"\n  {C.BOLD}{t.get('title', 'Tanpa judul')}{C.RESET}")
            print(f"    Status:     {status}")
            print(f"    Pelaksana:  {t.get('assignee', '-')}")
            print(f"    Jenis:      {t.get('kind', '-')}")
            print(f"    Dibuat:     {t.get('created_at', '-')}")
        print()
    except Exception as e:
        print(f"\n  {C.RED}Error: {e}{C.RESET}\n")


def cmd_health(cfg: dict):
    """Cek kesehatan semua komponen."""
    header("CyyMuse — Health Check")

    checks = [
        ("Laravel Backend", f"{cfg['backend_url']}/api/health"),
        ("Python Bridge", f"{cfg['bridge_url']}/healthz"),
    ]
    for name, url in checks:
        try:
            r = requests.get(url, timeout=5)
            if r.status_code == 200:
                print(f"  {C.GREEN}✓{C.RESET} {name}: {C.GREEN}OK{C.RESET} ({r.elapsed.total_seconds()*1000:.0f}ms)")
            else:
                print(f"  {C.RED}✕{C.RESET} {name}: HTTP {r.status_code}")
        except requests.ConnectionError:
            print(f"  {C.RED}✕{C.RESET} {name}: {C.RED}Connection refused{C.RESET}")
        except Exception as e:
            print(f"  {C.RED}✕{C.RESET} {name}: {e}")
    print()


def cmd_logs(cfg: dict):
    """Tampilkan log aktivitas terakhir."""
    header("CyyMuse — Log Aktivitas (20 terakhir)")
    try:
        r = requests.get(f"{cfg['backend_url']}/api/activity-log?limit=20", timeout=10,
                         headers={"Authorization": f"Bearer {cfg['api_key']}"})
        logs = r.json().get("data", [])
        if not logs:
            print(f"\n  {C.DIM}Belum ada aktivitas.{C.RESET}\n")
            return
        for entry in logs:
            ts = entry.get("created_at", "")[:19]
            action = entry.get("action", "?")
            actor = entry.get("actor", "?")
            detail = entry.get("detail", "")
            print(f"  {C.DIM}{ts}{C.RESET}  {actor:<15} {action:<25} {detail}")
        print()
    except Exception as e:
        print(f"\n  {C.RED}Error: {e}{C.RESET}\n")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    parser = argparse.ArgumentParser(
        prog="cyymuse",
        description="CyyMuse CLI — Dashboard command-line tool",
    )
    sub = parser.add_subparsers(dest="command")
    sub.add_parser("status", help="Ringkasan status pool")
    sub.add_parser("accounts", help="Daftar akun Muse")
    sub.add_parser("tasks", help="Daftar tugas aktif")
    sub.add_parser("health", help="Health check semua komponen")
    sub.add_parser("logs", help="Log aktivitas terakhir")

    args = parser.parse_args()
    cfg = get_config()

    commands = {
        "status": cmd_status,
        "accounts": cmd_accounts,
        "tasks": cmd_tasks,
        "health": cmd_health,
        "logs": cmd_logs,
    }

    if args.command in commands:
        commands[args.command](cfg)
    else:
        parser.print_help()
        print(f"\n  {C.DIM}Set CYYMUSE_API_KEY environment variable untuk auth.{C.RESET}")
        print(f"  {C.DIM}Set CYYMUSE_BACKEND_URL untuk backend kustom (default: {DEFAULT_BACKEND}).{C.RESET}\n")


if __name__ == "__main__":
    main()
