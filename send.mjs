#!/usr/bin/env node
/**
 * send.mjs —— 往叠号当前群聊并行发一条提示词（自动用 activeGroupId）
 *
 * 用法:
 *   node send.mjs "提示词内容"
 *   node send.mjs --file=D:\prompt.txt
 *   node send.mjs --wait=40 "提示词"        发送后等待 N 秒观察回复（默认 20）
 *   MAAM_GROUP=<群id> node send.mjs "..."   指定群
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
const argv = process.argv.slice(2);
const waitArg = argv.find(a => a.startsWith('--wait='));
const waitSec = waitArg ? Math.max(0, parseInt(waitArg.slice(7), 10) || 0) : 20;
const fileArg = argv.find(a => a.startsWith('--file='));
let prompt = argv.filter(a => !a.startsWith('--')).join(' ').trim();
if (!prompt && fileArg) prompt = fs.readFileSync(fileArg.slice(7), 'utf8').trim();
if (!prompt) {
  console.error('用法: node send.mjs "提示词"  或  node send.mjs --file=D:\\p.txt');
  process.exit(1);
}

const b = await chromium.connectOverCDP(CDP);
const page = b.contexts().flatMap(c => c.pages()).find(p => /tauri\.localhost/.test(p.url()));
if (!page) {
  console.error('[!] tauri main window not found');
  await b.close();
  process.exit(2);
}

const state = await page.evaluate(async () => {
  try { return await window.__TAURI_INTERNALS__.invoke('get_manager_state', {}); }
  catch (e) { return { __error: String((e && e.message) || e) }; }
});
if (state.__error) {
  console.error('[!] get_manager_state failed:', state.__error);
  await b.close();
  process.exit(3);
}

const firstGroup = (state.groupChats || [])[0];
const gid = process.env.MAAM_GROUP || state.activeGroupId || (firstGroup && firstGroup.id);
if (!gid) {
  console.error('[!] 没有 activeGroupId：先在叠号里打开一个群聊');
  await b.close();
  process.exit(4);
}
const g = (state.groupChats || []).find(x => x.id === gid);
console.log(`群聊: ${g ? g.name : '(未知)'}  id=${gid}`);
if (g) console.log(`模式: ${g.workflowMode}   成员: ${(g.memberKeys || g.members || []).length || '(未报告)'}`);

const res = await page.evaluate(async ([gid, content]) => {
  try {
    const v = await window.__TAURI_INTERNALS__.invoke('send_group_message', {
      groupId: gid,
      content,
      targetMembers: null,
      autoChannels: null,
    });
    const gg = (v && v.groupChats || []).find(x => x.id === gid) || (v && v.groupChats || [])[0];
    return { ok: true, count: (gg && gg.messages ? gg.messages.length : 0) };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}, [gid, prompt]);

if (!res.ok) {
  console.error('[FAIL]', res.error);
  await b.close();
  process.exit(5);
}
console.log(`[OK] 已发送，群内消息数 ${res.count}`);

if (waitSec > 0) {
  console.log(`\n等待 ${waitSec}s 观察回复...`);
  await page.waitForTimeout(waitSec * 1000);
  const after = await page.evaluate(async () => {
    try { return await window.__TAURI_INTERNALS__.invoke('get_manager_state', {}); }
    catch (e) { return null; }
  });
  if (after) {
    const gg = (after.groupChats || []).find(x => x.id === (process.env.MAAM_GROUP || after.activeGroupId))
      || (after.groupChats || [])[0];
    const msgs = (gg && gg.messages) || [];
    console.log('最近消息:');
    msgs.slice(-4).forEach(m => {
      const who = m.senderName || (m.sender && m.sender.uuid) || '-';
      console.log(`  [${m.role}] ${who}: ${String(m.content || '').replace(/\s+/g, ' ').slice(0, 70)}${m.status ? ' (' + m.status + ')' : ''}`);
    });
  }
}

await b.close();
