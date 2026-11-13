@echo off
title Scaloz Asset Inventory Launcher
echo ========================================================
echo   Launching Scaloz Asset Inventory Portal
echo   - Backend:  http://localhost:8082
echo   - Frontend: http://localhost:3002
echo ========================================================
echo.
echo [1/2] Starting Backend in new window...
start "Scaloz Asset Backend (Port 8082)" cmd /k "%~dp0run-backend.bat"

echo Waiting 5 seconds for backend initialization...
timeout /t 5 /nobreak >nul

echo [2/2] Starting Frontend in new window...
start "Scaloz Asset Frontend (Port 3002)" cmd /k "%~dp0run-frontend.bat"

echo.
echo Both services are starting in separate windows.
echo You can close this launcher window.
pause
