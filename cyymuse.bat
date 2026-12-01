@echo off
setlocal
set "PYTHON=C:\CyyMuse\bridge\venv\Scripts\python.exe"
if not exist "%PYTHON%" (
    set "PYTHON=python"
)
"%PYTHON%" "C:\CyyMuse\cli\cyymuse.py" %*
endlocal
