#!/usr/bin/env node
/**
 * tauri.mjs —— 通过 CDP 在叠号主窗口里调用 Tauri 命令
 *
 * 用法:
 *   node tauri.mjs --probe                             看主窗口有没有注入 Tauri API
 *   node tauri.mjs get_manager_state                   读全部状态（含群聊 id、账号列表）
 *   node tauri.mjs send_group_message '{"groupId":"...","content":"提示词"}'
 *
 * 说明: 账号页面跑在独立的 WebView2 环境里，CDP 看不到；
 *       但主窗口（tauri.localhost）能看到，而主窗口能调所有 Rust 命令，
 *       等于拿到了叠号的完整控制台。
 */
import { chromium } from 'playwright-core';

const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
const [cmd, argsJson] = process.argv.slice(2);

const b = await chromium.connectOverCDP(CDP);
const pages = b.contexts().flatMap(c => c.pages());
const page = pages.find(p => /tauri\.localhost|^http:\/\/localhost/.test(p.url()));
if (!page) {
  console.error('[!] 找不到叠号主窗口。已看到的页面：');
  pages.forEach(p => console.error('    ' + p.url()));
  await b.close();
  process.exit(2);
}

const probe = await page.evaluate(() => {
  const i = window.__TAURI_INTERNALS__;
  return {
    internalsType: typeof i,
    keys: i ? Object.keys(i) : [],
    hasGlobalTauri: typeof window.__TAURI__ !== 'undefined',
    title: document.title,
  };
});

if (!cmd || cmd === '--probe') {
  console.log(JSON.stringify(probe, null, 1));
  await b.close();
  process.exit(0);
}

if (!probe.keys.includes('invoke')) {
  console.error('[!] 主窗口里没有 __TAURI_INTERNALS__.invoke，无法调用命令');
  console.error('    probe:', JSON.stringify(probe));
  await b.close();
  process.exit(3);
}

const args = argsJson ? JSON.parse(argsJson) : {};
const res = await page.evaluate(async ([c, a]) => {
  try {
    const v = await window.__TAURI_INTERNALS__.invoke(c, a);
    return { ok: true, value: v };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
}, [cmd, args]);

console.log(JSON.stringify(res, null, 1));
await b.close();
