@echo off
echo Launching Organice Insta Preview in your browser...
start http://localhost:3000/launch
if %errorlevel% neq 0 (
  start "" "%~dp0insta-launch-preview.html"
)
exit
