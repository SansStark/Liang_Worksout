@echo off
setlocal
cd /d "%~dp0"
curl.exe --noproxy "*" -fsS --max-time 2 http://127.0.0.1:5187/explore 2>nul | findstr /C:"Liang page" >nul
if not errorlevel 1 (
  start "" "http://127.0.0.1:5187/explore"
  exit /b
)
call pnpm run dev --host 127.0.0.1 --port 5187 --strictPort --open /explore
if errorlevel 1 pause
