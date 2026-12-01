@echo off
title CyyMuse Backend (Laravel 13)
cd /d "%~dp0"

tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I /N "mysqld.exe">NUL
if not "%ERRORLEVEL%"=="0" (
    echo Menjalankan MySQL...
    start "CyyMuse MySQL" /min "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe" --defaults-file="%~dp0my.ini"
    timeout /t 2 /nobreak >nul
)

cd /d "%~dp0backend"
echo Menjalankan Laravel 13 di http://127.0.0.1:8000 ...
php artisan serve --host=127.0.0.1 --port=8000
pause
