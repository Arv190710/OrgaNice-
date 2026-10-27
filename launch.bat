@echo off
setlocal
cd /d "%~dp0"
title Organice Insta Launch Preview

echo ===================================================================
echo   Organice - Starting Insta Launch Preview Studio
echo ===================================================================
echo.

where node >nul 2>&1
if %errorlevel% equ 0 (
  node scripts/launch.js
) else (
  echo [!] Node.js not detected in PATH. Opening standalone preview...
  start "" "%~dp0insta-launch-preview.html"
)

endlocal
