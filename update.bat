@echo off
setlocal
set "URL=https://github.com/anything051/maam-codex-kit/releases/latest/download/maam-kit.zip"
set "TMP=%TEMP%\maam-kit.zip"
echo [i] downloading latest kit from github...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop'; Invoke-WebRequest '%URL%' -OutFile '%TMP%' -UseBasicParsing; Expand-Archive '%TMP%' -DestinationPath '%~dp0' -Force; Write-Host '[OK] updated' -ForegroundColor Green"
if errorlevel 1 (echo [FAIL] update failed & pause & exit /b 1)
node --version >nul 2>&1 && (
  echo [OK] files refreshed, node_modules untouched
)
pause
