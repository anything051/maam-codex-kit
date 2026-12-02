@echo off
setlocal
set "ZIPURL=https://codeload.github.com/anything051/maam-codex-kit/zip/refs/heads/main"
echo [i] pulling latest scripts from GitHub (main branch)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$t=Join-Path $env:TEMP 'maam-upd'; Remove-Item $t -Recurse -Force -ErrorAction SilentlyContinue;" ^
  "Invoke-WebRequest '%ZIPURL%' -OutFile (Join-Path $env:TEMP 'maam-main.zip') -UseBasicParsing;" ^
  "Expand-Archive (Join-Path $env:TEMP 'maam-main.zip') $t -Force;" ^
  "$src=(Get-ChildItem $t -Directory | Select-Object -First 1).FullName;" ^
  "Copy-Item (Join-Path $src '*') '%~dp0' -Force;" ^
  "Write-Host ('[OK] updated from ' + $src) -ForegroundColor Green"
if errorlevel 1 (echo [FAIL] update failed & pause & exit /b 1)
echo [i] node_modules untouched. Run: node ping.mjs
pause
