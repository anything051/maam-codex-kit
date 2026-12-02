import { chromium } from 'playwright-core';
const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
try {
  const b = await chromium.connectOverCDP(CDP);
  const pages = b.contexts().flatMap(c => c.pages());
  console.log(`[OK] connected ${CDP}, ${pages.length} page(s)`);
  pages.forEach((p, i) => console.log(`   #${i + 1} ${p.url()}`));
  const muse = pages.filter(p => /muse\.ai/i.test(p.url()));
  console.log(muse.length ? `\nmuse pages: ${muse.length} -> ready for batch.mjs` : '\n[!] no muse page. Open each account first.');
  await b.close();
} catch (e) {
  console.error(`[FAIL] cannot reach ${CDP}\n   ${e.message}\n   check: started via start-debug.bat / right port / firewall`);
  process.exit(2);
}
