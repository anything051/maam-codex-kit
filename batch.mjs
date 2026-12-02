#!/usr/bin/env node
/**
 * batch.mjs —— 把一个提示词并行投给叠号里所有 muse 页面
 *
 * 用法:
 *   node batch.mjs "提示词内容"
 *   node batch.mjs --list                     只列出页面，不做操作
 *   node batch.mjs --dry "提示词"              只填不提交
 *
 * 环境变量:
 *   MAAM_CDP   调试地址，默认 http://127.0.0.1:9222
 *   MAAM_URL   页面过滤正则，默认 muse\\.ai
 */
import { chromium } from 'playwright-core';

const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
const URL_RE = new RegExp(process.env.MAAM_URL || 'muse\\.ai', 'i');

const args = process.argv.slice(2);
const listOnly = args.includes('--list');
const dryRun = args.includes('--dry');
const fileArg = args.find(a => a.startsWith('--file='));
let prompt = args.filter(a => !a.startsWith('--')).join(' ').trim();
if (!prompt && fileArg) {
  const fs = await import('node:fs');
  prompt = fs.readFileSync(fileArg.slice(7), 'utf8').trim();
}
if (!prompt && args.includes('--stdin')) {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  prompt = Buffer.concat(chunks).toString('utf8').trim();
}

const INPUT_SEL = [
  'textarea',
  'div[contenteditable="true"]',
  '[contenteditable="true"]',
  'input[type="text"]',
];
const SEND_RE = /^(生成|立即生成|开始生成|发送|提交|创建|开始|Generate|Send|Submit|Create|Run|Go)$/i;

function log(...a) { console.log(...a); }

async function findInput(page) {
  for (const sel of INPUT_SEL) {
    const loc = page.locator(sel).first();
    if (await loc.count().catch(() => 0)) {
      const visible = await loc.isVisible().catch(() => false);
      if (visible) return { loc, sel };
    }
  }
  return null;
}

async function findSendButton(page) {
  // 1) 优先按可访问名精确匹配
  const candidates = page.getByRole('button');
  const n = await candidates.count().catch(() => 0);
  for (let i = 0; i < n; i++) {
    const b = candidates.nth(i);
    const name = (await b.innerText().catch(() => '') || '').trim();
    if (!name || name.length > 12) continue;
    if (!SEND_RE.test(name)) continue;
    if (await b.isVisible().catch(() => false) && await b.isEnabled().catch(() => true)) {
      return { loc: b, name };
    }
  }
  // 2) 退而求其次：输入框附近最后一个可见按钮
  const all = page.locator('button');
  const total = await all.count().catch(() => 0);
  for (let i = total - 1; i >= 0; i--) {
    const b = all.nth(i);
    if (await b.isVisible().catch(() => false)) {
      const name = (await b.innerText().catch(() => '') || '').trim();
      if (name.length <= 12) return { loc: b, name };
    }
  }
  return null;
}

async function submitOne(page, idx, prompt) {
  const tag = `#${idx}`;
  const input = await findInput(page);
  if (!input) throw new Error('找不到输入框');
  await input.loc.click({ timeout: 10000 });
  await input.loc.fill('').catch(() => {});
  await input.loc.fill(prompt);

  const value = (await input.loc.inputValue().catch(() => null)) ??
    (await input.loc.innerText().catch(() => ''));
  if (!value || !value.includes(prompt.slice(0, 12))) {
    throw new Error('输入未生效（可能是受控组件没触发事件）');
  }

  if (dryRun) return `${tag} 已填入（dry，未提交）`;

  const btn = await findSendButton(page);
  if (btn) {
    await btn.loc.click({ timeout: 10000 });
    return `${tag} 已填入并点击「${btn.name || '按钮'}」`;
  }
  await input.loc.press('Enter');
  return `${tag} 已填入并按 Enter（未找到发送按钮）`;
}

async function main() {
  const browser = await chromium.connectOverCDP(CDP);
  const pages = browser.contexts().flatMap(c => c.pages()).filter(p => URL_RE.test(p.url()));
  log(`CDP: ${CDP}`);
  log(`匹配 ${URL_RE} 的页面: ${pages.length} 个`);
  pages.forEach((p, i) => log(`  #${i + 1} ${p.url()}`));

  if (listOnly || !pages.length) { await browser.close(); process.exit(pages.length ? 0 : 2); }
  if (!prompt) { console.error('缺少提示词'); await browser.close(); process.exit(1); }
  if (dryRun) log('--- DRY RUN，只填不提交 ---');

  const results = await Promise.allSettled(
    pages.map((p, i) => submitOne(p, i + 1, prompt))
  );

  let ok = 0, fail = 0;
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') { ok++; log(`✅ ${r.value}`); }
    else { fail++; console.error(`❌ #${i + 1} ${r.reason.message}`); }
  });

  await browser.close();
  log(`\n完成: 成功 ${ok} / 失败 ${fail}`);
  process.exit(fail ? 3 : 0);
}

main().catch(e => { console.error('致命错误:', e.message); process.exit(9); });
