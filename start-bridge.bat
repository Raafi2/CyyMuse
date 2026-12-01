@echo off
title CyyMuse Python Bridge
cd /d "%~dp0bridge"
echo Menjalankan Python Bridge di http://127.0.0.1:18620 ...
.\venv\Scripts\python.exe main.py
pause
