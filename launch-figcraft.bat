@echo off
setlocal enabledelayedexpansion
title FigCraft Studio Live Sync — Organice

set FIGCRAFT_EXE=C:\Program Files\FigCraft\figcraft.exe
set DEFAULT_FILE=%~dp0organice-showcase.figcraft
set PREVIEW_PNG=%~dp0organice-showcase-preview.png
set PORT=7777

echo ===================================================================
echo   ORGANICE DESIGN STUDIO - FIGCRAFT LIVE SYNC
echo ===================================================================
echo.

if not exist "%FIGCRAFT_EXE%" (
  echo [!] FigCraft executable not found at "%FIGCRAFT_EXE%"
  echo Please make sure FigCraft is installed in Program Files.
  pause
  exit /b 1
)

echo [1/3] Checking if FigCraft is already running on port %PORT%...
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); exit 0 } catch { exit 1 }"
if %errorlevel% equ 0 (
  echo [*] FigCraft is ALREADY listening on port %PORT%!
) else (
  echo [2/3] Launching FigCraft Desktop GUI with control port %PORT%...
  powershell -NoProfile -Command "Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = '\"%FIGCRAFT_EXE%\" --control %PORT% \"%DEFAULT_FILE%\"' } | Out-Null"

  echo Waiting for FigCraft live sync engine to initialize...
  for /l %%i in (1,1,15) do (
    timeout /t 1 /nobreak >nul
    powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); exit 0 } catch { exit 1 }"
    if !errorlevel! equ 0 (
      goto :connected
    )
  )
  echo [!] FigCraft launched, waiting for manual connection...
)

:connected
echo [3/3] FigCraft Studio is ACTIVE on 127.0.0.1:%PORT%!
echo.
echo ===================================================================
echo   LIVE PROGRESS READY:
echo   Every design command executed by the AI will now update live
echo   on your screen inside the FigCraft Desktop window!
echo ===================================================================
echo.
echo Choose an option:
echo   [1] Watch Live Design Streaming Demo (Materializes Organice UI live)
echo   [2] Keep FigCraft open in background for live Antigravity design
echo   [3] Open rendered design screenshot preview
echo   [Q] Quit this menu (FigCraft continues running)
echo.

set /p CHOICE="Enter selection [1, 2, 3, Q]: "

if "%CHOICE%"=="1" (
  echo.
  echo Starting Live Design Streaming...
  node "%~dp0scripts\figcraft-live-designer.js"
  echo.
  pause
  goto :eof
)

if "%CHOICE%"=="2" (
  echo FigCraft Desktop is running on port %PORT%. You can switch to the window now!
  timeout /t 3
  goto :eof
)

if "%CHOICE%"=="3" (
  if exist "%PREVIEW_PNG%" (
    start "" "%PREVIEW_PNG%"
  ) else (
    echo Preview file not found yet. Run option 1 first!
    pause
  )
  goto :eof
)

echo FigCraft remains active on port %PORT%.
endlocal
