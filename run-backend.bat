@echo off
title Scaloz Asset Backend (Port 8084)
echo ========================================================
echo   Starting Scaloz Asset Inventory Backend (Spring Boot)
echo   Port: 8084
echo ========================================================

cd /d "%~dp0backend"
if exist "target\asset-inventory-backend-1.0.0-SNAPSHOT.jar" (
    echo Launching pre-built optimized executable JAR on port 8084...
    java -jar "target\asset-inventory-backend-1.0.0-SNAPSHOT.jar" --server.port=8084 --spring.profiles.active=dev
) else (
    echo JAR not found, launching with Maven...
    mvn spring-boot:run -Dspring-boot.run.arguments="--server.port=8084 --spring.profiles.active=dev"
)
