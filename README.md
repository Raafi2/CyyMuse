# CyyMuse

**Kantor Virtual untuk Semua Akun Muse** — by Cimbelo

Satu pemilik, banyak Muse, terasa seperti satu tim yang hidup di satu kantor.

## Stack

| Layer | Teknologi |
|---|---|
| Frontend | React TSX + Vite + shadcn/ui + React Three Fiber |
| Backend | Laravel 13 + Laravel Reverb (WebSocket) |
| Bridge | Python FastAPI (CDP, Chrome headless) |
| Database | MySQL 8 |
| CLI | `cyymuse` command-line tool |

## Struktur

```
CyyMuse/
├── backend/     ← Laravel 13
├── frontend/    ← React TSX + Vite
├── bridge/      ← Python FastAPI
├── cli/         ← Dashboard CLI
└── docs/        ← Blueprint & dokumentasi
```

## Quick Start

```bash
# Backend
cd backend
composer install
php artisan migrate
php artisan serve

# Frontend
cd frontend
npm install
npm run dev

# Bridge
cd bridge
pip install -r requirements.txt
python main.py

# CLI
cd cli
pip install -e .
cyymuse status
```
