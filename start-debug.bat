@echo off
setlocal
set "APP_DIR=%LOCALAPPDATA%\Diehao"
set "APP=%APP_DIR%\multi-agent-account-manager.exe"
if not exist "%APP%" (
  for %%f in ("%APP_DIR%\*.exe") do set "APP=%%f"
)
if not exist "%APP%" (
  echo [ERROR] exe not found under %APP_DIR%
  echo Run:  dir "%APP_DIR%" *.exe
  pause & exit /b 1
)
echo [i] launching: %APP%
set "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222"
start "" "%APP%"
echo [i] waiting 12s for the WebView2 to come up...
timeout /t 12 >nul
curl.exe -s -m 3 http://127.0.0.1:9222/json/version >nul 2>&1
if errorlevel 1 (
  echo [FAIL] 9222 is NOT open.
  echo        Try the registry policy, see README section 8.
) else (
  echo [OK] debug port 9222 is ready. Now run:  node ping.mjs
)
pause
