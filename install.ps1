# 叠号 codex 工具包一键安装（Windows PowerShell）
$ErrorActionPreference = 'Stop'
$dest = 'C:\maam'
try { New-Item -ItemType Directory -Force -Path $dest -ErrorAction Stop | Out-Null }
catch { $dest = Join-Path $env:USERPROFILE 'maam'; New-Item -ItemType Directory -Force -Path $dest | Out-Null }
$url  = 'https://github.com/anything051/maam-codex-kit/releases/latest/download/maam-kit.zip'

Write-Host "==> 下载工具包" -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$zip = Join-Path $env:TEMP 'maam-kit.zip'
Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
Expand-Archive -Path $zip -DestinationPath $dest -Force

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "==> 未检测到 Node.js。请先安装 LTS：https://nodejs.org/ 然后重开 PowerShell 再运行本脚本" -ForegroundColor Yellow
  exit 1
}

Write-Host "==> 安装依赖（playwright-core）" -ForegroundColor Cyan
Set-Location $dest
npm.cmd config set registry https://registry.npmmirror.com | Out-Null
if (-not (Test-Path package.json)) { npm.cmd init -y | Out-Null }
npm.cmd i playwright-core

Write-Host ""
Write-Host "==> 完成。文件在 $dest" -ForegroundColor Green
Write-Host "    下一步：" -ForegroundColor Green
Write-Host "      1) 双击 start-debug.bat 启动叠号（先关掉「同代理仅保活当前账号」）" -ForegroundColor Green
Write-Host "      2) node ping.mjs        验证连接" -ForegroundColor Green
Write-Host "      3) node probe.mjs probe.txt   抓页面结构" -ForegroundColor Green
