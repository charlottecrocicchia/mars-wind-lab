@echo off
setlocal
cd /d "%~dp0"
title Martian Dichotomy
if not exist ".venv\Scripts\python.exe" (
  echo First start: preparing the local Python environment. This takes a few minutes.
  where py >nul 2>nul
  if errorlevel 1 (python -m venv .venv) else (py -3 -m venv .venv)
  if not exist ".venv\Scripts\python.exe" (
    echo Python 3.11 or newer is required: https://www.python.org/downloads/
    pause
    exit /b 1
  )
  ".venv\Scripts\python.exe" -m pip install --quiet -e .
  if errorlevel 1 (
    echo Installation failed. Check the internet connection and start again.
    rmdir /s /q .venv
    pause
    exit /b 1
  )
)
echo Martian Dichotomy : http://127.0.0.1:8765
echo Keep this window open while you use the site. Close it to stop.
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start http://127.0.0.1:8765"
".venv\Scripts\python.exe" -m uvicorn marswind.server:app --app-dir src --host 127.0.0.1 --port 8765
pause
