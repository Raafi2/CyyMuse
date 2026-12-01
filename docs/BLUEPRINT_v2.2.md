# Blueprint CyyMuse v2.2

**Tanggal:** 1 Desember 2026  
**Status:** Implementasi Siap Pakai (Ready & Deployed)  
**Pemilik Ide:** Cimbelo  

---

## 1. Ringkasan Eksekutif & Stack Terpasang

CyyMuse adalah aplikasi "kantor virtual" untuk multi-akun Muse (muse.ai) milik satu pemilik, terhubung dalam satu koordinasi orkestrasi terpusat.

### Stack Resmi Terpasang:
- **Backend:** **Laravel 13** (PHP 8.5) — Routing, Eloquent ORM, Migration, Queue, Notification Engine.
- **Database:** **MySQL 8.4** — Konfigurasi dedicated data dictionary di `C:\CyyMuse\mysql_data` & `C:\CyyMuse\my.ini`.
- **Frontend:** **React 19 + TypeScript (Vite)** — UI anti-slop profesional (Linear / GitHub Primer theme), interaksi real-time, tab navigasi terpadu.
- **Bridge:** **Python FastAPI** — Manajemen token sesi (`hatch_sess`), keepalive 15 menit, panen rotasi cookie, wakeup VM.
- **CLI Dashboard:** **`cyymuse`** — Perintah command-line untuk memantau status pool, tugas, dan kesehatan server.

---

## 2. Fitur Tambahan Sesuai Permintaan Owner

### 2.1 Notifikasi ala Shopee (In-App Push & Real-time Badge)
- **Top Bar Bell Icon**: Ikon lonceng interaktif di navbar dengan badge angka merah terang (mis. `(3)` atau `99+`).
- **Shopee Popover**: Dropdown menu lengkap dengan status pesan, filter belum dibaca, dan tombol satu-klik "Baca Semua".
- **Toast Notifications**: Notifikasi mengambang (floating stack) di pojok kanan atas layar dengan animasi halus dan warna status (hijau = berhasil, kuning = peringatan, merah = error).

### 2.2 Template Tugas (Task Templates)
- Preset instruksi rutin yang sering digunakan (Riset Pasar, Pembuatan Konten, Ekstraksi Dokumen, Automasi Browser, Brainstorming All-Hands).
- Fitur **"Gunakan Template"** satu klik yang langsung meluncurkan tugas tanpa perlu mengetik ulang brief.
- Pengguna dapat membuat dan menyimpan template baru dari antarmuka web.

### 2.3 Aturan Wajib: Tugas Langsung Dikerjakan (Tanpa Konfirmasi/Izin)
- **Zero Approval Gate**: Status "Menunggu Review" / izin manual ditiadakan.
- Alur State Machine:
  ```
  Baru ──► Antre ──► Dikerjakan ──► Selesai
                         │
                         ├──► Gagal (setelah failover habis)
                         └──► Dibatalkan
  ```
- Saat tugas dibuat, Manager otomatis memilih Muse terbaik berdasarkan sisa limit & status kesehatan, lalu langsung mengeksekusi tugas.

### 2.4 Dashboard CLI (`cyymuse`)
Tersedia perintah praktis langsung dari terminal:
```bash
.\cyymuse.bat status      # Ringkasan status pool akun & tugas
.\cyymuse.bat accounts    # Tabel detail semua akun Muse
.\cyymuse.bat tasks       # Pantau tugas aktif & pelaksananya
.\cyymuse.bat health      # Health check koneksi Backend & Bridge
.\cyymuse.bat logs        # 20 log aktivitas terakhir
```

---

## 3. Cara Menjalankan CyyMuse

Di folder `C:\CyyMuse\`, telah disiapkan file launcher otomatis:

1. **Jalankan Semua Layanan Sekaligus**:
   - Cukup klik dua kali **`start-all.bat`**.
   - Skrip ini otomatis memeriksa dan menyalakan MySQL, Python Bridge (port 18620), Laravel Backend (port 8000), Vite Frontend (port 5173), dan langsung membuka browser Anda.
2. **Akses Antarmuka**:
   - **Frontend Web**: [http://localhost:5173](http://localhost:5173)
   - **Backend API**: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
   - **Bridge Service**: [http://127.0.0.1:18620/healthz](http://127.0.0.1:18620/healthz)
