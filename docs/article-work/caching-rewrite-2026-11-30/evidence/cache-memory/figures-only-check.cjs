// Check the figures-only review copy: accessibility labels stay "Figure N" after a tab
// changes, and no article prose is present. Usage: NODE_PATH=... node figures-only-check.cjs <base> <png>
const { chromium } = require('playwright');
const [base, png] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto(base + '/review-figures/cache-memory/');
  await p.waitForTimeout(500);
  const labels = await p.$$eval('[role=img]', els => els.map(e => e.getAttribute('aria-label')));
  const tabs = await p.$$('figure [data-variant-action]');
  await tabs[1].click();
  const after = await p.$$eval('[role=img]', els => els.map(e => e.getAttribute('aria-label')));
  const paragraphs = await p.$$eval('article > p, article section p', els => els.length);
  console.log(JSON.stringify({ labels, after, paragraphs }));
  await p.screenshot({ path: png });
  await b.close();
})();
