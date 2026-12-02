@echo off
chcp 65001 >nul
set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222
set APP=C:\Users\Administrator\AppData\Local\Diehao\叠号.exe
if not exist "%APP%" (
  echo 找不到 %APP%
  echo 请把本文件里的 APP= 这行改成实际的 exe 路径（在 Diehao 目录里 dir *.exe 看一下）
  pause & exit /b 1
)
start "" "%APP%"
echo 已启动，等待 10 秒后自动检查调试端口...
timeout /t 10 >nul
curl.exe -s -m 3 http://127.0.0.1:9222/json/version >nul && (
  echo ✅ 调试端口 9222 已就绪
) || (
  echo ❌ 9222 没开。试试注册表方案，见 README
)
pause
