@echo off
title Scaloz Asset Frontend (Port 3004)
echo ========================================================
echo   Starting Scaloz Asset Inventory Frontend
echo   URL: http://localhost:3004
echo ========================================================
cd /d "%~dp0frontend"
npm start
