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
set "EXENAME=multi-agent-account-manager.exe"
for %%F in ("%APP%") do set "EXENAME=%%~nxF"
echo [i] killing %EXENAME% ...
taskkill /F /IM "%EXENAME%" >nul 2>&1
timeout /t 3 >nul
echo [i] launching with WebView2 debug switch...
start "" "%APP%" --edge-webview-switches=--remote-debugging-port=9222
echo [i] waiting 12s ...
timeout /t 12 >nul
curl.exe -s -m 3 http://127.0.0.1:9222/json/version | findstr /C:"Browser" >nul 2>&1
if errorlevel 1 (
  echo [FAIL] 9222 not open. See README section 8.
) else (
  echo [OK] debug port 9222 ready. Run:  node ping.mjs
)
pause
