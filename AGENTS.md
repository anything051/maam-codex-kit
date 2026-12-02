# 叠号 → Muse 批量投递

本目录提供一条能力：把一条提示词**并行**发给叠号里所有已登录的 Muse 账号。

## 什么时候用
用户说「发给 muse」「让几个号一起生成」「批量跑一下」「用这个提示词生成」时。

## 怎么调
```powershell
node send.mjs "提示词原文"
```

或（本目录已加入 PATH 时）：
```powershell
muse "提示词原文"
```

## 规矩（重要）

1. **提示词原样传入**。用户给什么就传什么，不要改写、不要翻译、不要加解释、不要加前缀后缀。
2. **用户给的是图片时**：先看图，写出一段精确的生成提示词，然后直接发送。不要反问「要我发吗」，直接做。
3. **发送后**：把脚本打印的「最近消息」贴给用户，说清有几个号在跑、状态如何。
4. **不要自己操作浏览器或 Muse 页面**，只用 `send.mjs`。
5. **报错时**原样贴出错误信息，最多重试 2 次。

## 前置条件（已配置好，不用动）

- 叠号以 `start-debug.bat` 启动，CDP 在 `127.0.0.1:9222`
- 叠号内有一个群聊，包含全部 Muse 账号，`workflowMode = parallel`
- 设置里「同代理仅保活当前账号」已关闭
- 当前群聊 id 存在 `activeGroupId` 里，`send.mjs` 会自动读取

## 排错

| 输出 | 处理 |
|---|---|
| `[!] tauri main window not found` | 叠号没启动或没带调试端口 → 跑 `start-debug.bat` |
| `ECONNREFUSED 127.0.0.1:9222` | 同上 |
| `[!] 没有 activeGroupId` | 叠号里没打开群聊 → 点一下左侧「群聊」 |
| `[FAIL] ...` | `send_group_message` 内部报错，原样贴给用户 |

## 其他命令

```powershell
node send.mjs --file=D:\prompt.txt    # 从文件读提示词
node send.mjs --wait=45 "..."          # 发完等 45 秒观察
node tauri.mjs --probe                 # 诊断 CDP / Tauri IPC
node ping.mjs                          # 看 CDP 能看到哪些页面
node tauri.mjs get_manager_state       # 读叠号完整状态
```
