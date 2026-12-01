@echo off
title CyyMuse — Launcher Semua Layanan
cd /d "%~dp0"

echo ==============================================================================
echo       CyyMuse — Kantor Virtual Multi-Akun Muse
echo ==============================================================================
echo.

:: 1. Cek / Start MySQL
echo [1/4] Memeriksa MySQL database...
tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I /N "mysqld.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo       [OK] MySQL sudah berjalan.
) else (
    echo       [..] Menjalankan MySQL server...
    start "CyyMuse MySQL" /min "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe" --defaults-file="%~dp0my.ini"
    timeout /t 3 /nobreak >nul
)

:: 2. Start Python Bridge
echo [2/4] Menjalankan Python Bridge (port 18620)...
start "CyyMuse Python Bridge" /min cmd /c "cd /d %~dp0bridge && .\venv\Scripts\python.exe main.py"
timeout /t 2 /nobreak >nul

:: 3. Start Laravel Backend
echo [3/4] Menjalankan Laravel 13 Backend (port 8000)...
start "CyyMuse Backend (Laravel 13)" cmd /c "cd /d %~dp0backend && php artisan serve --host=127.0.0.1 --port=8000"
timeout /t 2 /nobreak >nul

:: 4. Start React Frontend
echo [4/4] Menjalankan React TSX Frontend (port 5173)...
start "CyyMuse Frontend (React Vite)" cmd /c "cd /d %~dp0frontend && npm run dev"
timeout /t 3 /nobreak >nul

echo.
echo ==============================================================================
echo   Semua layanan CyyMuse telah berjalan!
echo   Frontend Web  : http://localhost:5173
echo   Backend API   : http://127.0.0.1:8000/api/health
echo   Bridge API    : http://127.0.0.1:18620/healthz
echo.
echo   Untuk membuka CLI Dashboard di terminal:
echo   .\cyymuse.bat status
echo ==============================================================================
echo.

:: Buka browser otomatis
start http://localhost:5173

pause
