@echo off
title Scaloz Asset Backend (Port 8082)
echo ========================================================
echo   Starting Scaloz Asset Inventory Backend (Spring Boot)
echo   Port: 8082
echo ========================================================

REM Free port 8082 if an old zombie process is holding it
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8082" ^| findstr "LISTENING"') do (
    echo Freeing port 8082 (terminating PID %%a)...
    taskkill /F /PID %%a >nul 2>&1
)

cd /d "%~dp0backend"
mvn spring-boot:run
