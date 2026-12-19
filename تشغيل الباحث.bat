@echo off
chcp 65001 >nul
title Albahith - local server
cd /d "%~dp0"
echo Starting Albahith at http://localhost:5530  (keep this window open; close it to stop)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 5530
pause
