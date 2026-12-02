import { chromium } from 'playwright-core';
const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
try {
  const b = await chromium.connectOverCDP(CDP);
  const pages = b.contexts().flatMap(c => c.pages());
  console.log(`✅ 连上 ${CDP}，共 ${pages.length} 个页面`);
  pages.forEach((p, i) => console.log(`   #${i + 1} ${p.url()}`));
  const muse = pages.filter(p => /muse\.ai/i.test(p.url()));
  console.log(muse.length ? `\n其中 muse 页面 ${muse.length} 个，可以跑 batch.mjs` : '\n⚠ 没有 muse 页面：先把账号一个个点开');
  await b.close();
} catch (e) {
  console.error(`❌ 连不上 ${CDP}\n   ${e.message}\n   检查：叠号是否用 start-debug.bat 启动 / 选错端口 / 防火墙`);
  process.exit(2);
}
