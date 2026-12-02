@echo off
setlocal
set "APP_DIR=%LOCALAPPDATA%\Diehao"
set "APP=%APP_DIR%\multi-agent-account-manager.exe"
if not exist "%APP%" (
  for %%f in ("%APP_DIR%\*.exe") do set "APP=%%f"
)
if not exist "%APP%" (
  echo [ERROR] exe not found under %APP_DIR%
  pause & exit /b 1
)
echo [i] killing running instance...
taskkill /F /IM "%~nxAPP%" >nul 2>&1
timeout /t 3 >nul
echo [i] launching with WebView2 debug switch: %APP%
start "" "%APP%" --edge-webview-switches=--remote-debugging-port=9222
echo [i] waiting 12s...
timeout /t 12 >nul
curl.exe -s -m 3 -o nul -w "port 9222: HTTP %%{http_code}\n" http://127.0.0.1:9222/json/version
curl.exe -s -m 3 http://127.0.0.1:9222/json/version | findstr /C:"Browser" >nul && (
  echo [OK] debug port ready. Run:  node ping.mjs
) || (
  echo [FAIL] 9222 not open. See README section 8 for the registry fallback.
)
pause
