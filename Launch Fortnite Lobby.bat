@echo off
title Fortnite Lobby Launcher
cd /d "%~dp0"

echo ========================================
echo        Fortnite Lobby Launcher
echo ========================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js from https://nodejs.org/ and try again.
    echo.
    pause
    exit /b 1
)

REM Check if the Vite dev server is already running on port 5173
netstat -ano | findstr ":5173 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo Server is already running! Opening http://localhost:5173/ ...
    start "" "http://localhost:5173/"
    timeout /t 2 >nul
    exit /b 0
)

REM Install dependencies if node_modules is missing
if not exist "node_modules" (
    echo Installing dependencies ^(first time only^)...
    call npm.cmd install
    if errorlevel 1 (
        echo [ERROR] Failed to install dependencies.
        pause
        exit /b 1
    )
    echo.
)

echo Starting Fortnite Lobby at http://localhost:5173/ ...
echo Keep this window open while using the lobby.
echo Press Ctrl+C or close this window to stop the server.
echo.

REM Open the default browser after Vite has a moment to start listening
start "" /b cmd /c "timeout /t 3 /nobreak >nul && start "" http://localhost:5173/"

REM Start Vite dev server
call npm.cmd run dev -- --port 5173 --strictPort
if errorlevel 1 (
    echo.
    echo [ERROR] Dev server exited with an error.
    pause
)
