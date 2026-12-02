@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -Command "Get-Clipboard -Raw | Set-Content -Encoding UTF8 _last.txt"
if not exist _last.txt (echo 剪贴板是空的 & pause & exit /b 1)
echo 正在发送到所有已打开的 muse 账号...
node batch.mjs --file=_last.txt
echo.
pause
