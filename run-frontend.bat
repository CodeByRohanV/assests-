@echo off
title Scaloz Asset Frontend (Port 3002)
echo ========================================================
echo   Starting Scaloz Asset Inventory Frontend
echo   URL: http://localhost:3002
echo ========================================================
cd /d "%~dp0frontend"
npm start
