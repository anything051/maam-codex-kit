#!/usr/bin/env node
/**
 * tauri.mjs —— 通过 CDP 在叠号主窗口里调用 Tauri 命令
 *
 * 用法:
 *   node tauri.mjs --probe
 *   node tauri.mjs get_manager_state
 *   node tauri.mjs send_group_message '{"groupId":"...","content":"..."}'
 */
import { chromium } from 'playwright-core';

const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
const [cmd, argsJson] = process.argv.slice(2);

const b = await chromium.connectOverCDP(CDP);
const pages = b.contexts().flatMap(c => c.pages());
const page = pages.find(p => /tauri\.localhost|^http:\/\/localhost/.test(p.url()));
if (!page) {
  console.error('[!] main window not found. pages seen:');
  pages.forEach(p => console.error('    ' + p.url()));
  await b.close();
  process.exit(2);
}

const probe = await page.evaluate(() => {
  const i = window.__TAURI_INTERNALS__;
  const own = i ? Object.getOwnPropertyNames(i) : [];
  const out = {
    title: document.title,
    internalsType: typeof i,
    ownNames: own,
    invokeType: typeof (i && i.invoke),
    postMessageType: typeof (i && i.postMessage),
    transformCallbackType: typeof (i && i.transformCallback),
    plugins: i && i.plugins ? Object.keys(i.plugins) : [],
    hasGlobalTauri: typeof window.__TAURI__ !== 'undefined',
    protoNames: i ? Object.getOwnPropertyNames(Object.getPrototypeOf(i) || {}) : [],
  };
  return out;
});

if (!cmd || cmd === '--probe') {
  console.log(JSON.stringify(probe, null, 1));
  // 自测：能 invoke 就直接读一次状态
  if (probe.invokeType === 'function') {
    const t = await page.evaluate(async () => {
      try {
        const v = await window.__TAURI_INTERNALS__.invoke('get_manager_state', {});
        return { ok: true, topKeys: Object.keys(v || {}) };
      } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
    });
    console.log('\nselfTest get_manager_state:', JSON.stringify(t));
  }
  await b.close();
  process.exit(0);
}

if (probe.invokeType !== 'function') {
  console.error('[!] no invoke. probe =', JSON.stringify(probe));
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
