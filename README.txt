===== 叠号 + codex 批量投递 muse 提示词 =====

一、安装依赖（只需一次）
  1. Node.js LTS：https://nodejs.org/  （装完重开 PowerShell，node -v 有版本号即可）
  2. npm 换源（国内必需）：
       npm.cmd config set registry https://registry.npmmirror.com
  3. 在本目录执行：
       npm.cmd init -y
       npm.cmd i playwright-core
     注意是 playwright-core，不是 playwright（后者会多下 300MB 浏览器，用不上）

二、启动叠号（带调试端口）
  1. 先把 5 个账号都点开一次，停在 muse 页面
  2. 设置里关掉「同代理仅保活当前账号」  ← 不关，切号会销毁上一个页面
  3. 双击 start-debug.bat
     （它用 --edge-webview-switches=--remote-debugging-port=9222 启动，
      这是 Windows 上唯一验证有效的方式；环境变量 WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS 会被吞）
     如果提示找不到 exe：在该 bat 里改 APP= 那一行

（路径说明：安装脚本优先用 C:\maam，写不进去会自动退到 %USERPROFILE%\maam）

三、验证
  node ping.mjs
    连上且列出 5 个 muse 页面 = 可以用了
    连不上 = 见文末排查

四、摸清页面结构（第一次用，做一次就够）
  node probe.mjs probe.txt
  把 probe.txt 发回来，据此确认输入框和"生成"按钮的选择器

五、发送
  方式 A（推荐）：把提示词复制到剪贴板 → 双击 send.bat
  方式 B：node batch.mjs "提示词内容"
  方式 C：node batch.mjs --file=D:\prompt.txt

  只列出页面不做操作：      node batch.mjs --list
  只填不提交（安全测试）：  node batch.mjs --dry "提示词"

六、可选参数（环境变量）
  MAAM_CDP   默认 http://127.0.0.1:9222
  MAAM_URL   页面过滤，默认 muse\.ai

七、排错
  ECONNREFUSED      → 叠号没带调试端口启动，重跑 start-debug.bat
  0 个 muse 页面    → 账号没点开，或保活开关没关
  找不到输入框      → 把 probe.txt 发回来，我改选择器
  输入未生效        → 该编辑器是受控组件，需要改 fill 方式
  点了没反应        → 发送按钮不是「生成/发送」类文案，probe.txt 里看实际文案

八、9222 打不开时的注册表方案（需管理员 PowerShell）
  reg add "HKLM\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments" /v "*" /t REG_SZ /d "--remote-debugging-port=9222" /f
  然后重开叠号，再 ping 一次
