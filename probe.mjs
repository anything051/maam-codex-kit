import { chromium } from 'playwright-core';
import fs from 'node:fs';
const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
const OUT = process.argv[2] || 'probe.txt';
const b = await chromium.connectOverCDP(CDP);
const RE = new RegExp(process.env.MAAM_URL || 'muse\\.ai', 'i');
const pages = b.contexts().flatMap(c => c.pages()).filter(p => RE.test(p.url()));
const lines = [`muse pages: ${pages.length}`];
for (const [i, p] of pages.entries()) {
  const info = await p.evaluate(() => ({
    url: location.href,
    title: document.title,
    fileInputs: document.querySelectorAll('input[type=file]').length,
    inputs: [...document.querySelectorAll('textarea,[contenteditable="true"],input[type=text]')]
      .slice(0, 12).map(e => ({ tag: e.tagName, ph: (e.placeholder || e.getAttribute('aria-label') || '').slice(0, 40), cls: String(e.className || '').slice(0, 50) })),
    buttons: [...document.querySelectorAll('button,[role=button]')]
      .map(e => (e.innerText || '').trim()).filter(Boolean).slice(0, 50),
    text: document.body.innerText.slice(0, 600),
  }));
  lines.push(`\n===== #${i + 1} ${info.url} =====`, JSON.stringify(info, null, 1));
}
fs.writeFileSync(OUT, lines.join('\n'));
console.log(`written ${OUT} (${pages.length} page(s))`);
await b.close();
