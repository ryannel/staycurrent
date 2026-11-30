// Screenshot every figure state of the built article: light and dark, 1280 and 375 px.
const { chromium } = require('playwright');
const out = process.argv[2];
const url = process.argv[3] || 'http://localhost:4408/learn/databases/application-caching/operating-caches/';
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const scheme of ['light', 'dark']) for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto(url, { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    report.push(`${scheme} ${width}: horizontal overflow ${overflow}px`);
    const figs = await page.$$('article figure');
    for (let i = 0; i < figs.length; i++) {
      const f = figs[i];
      const buttons = await f.$$('[data-variant-action]');
      const states = buttons.length ? buttons : [null];
      for (let j = 0; j < states.length; j++) {
        if (states[j]) { await states[j].click(); await page.waitForTimeout(150); }
        const tag = states[j] ? '-' + (await states[j].getAttribute('data-variant-action')) : '';
        await f.screenshot({ path: `${out}/f${i + 1}${tag}-${scheme}-${width}.png` });
      }
    }
    await page.close();
  }
  console.log(report.join('\n'));
  await browser.close();
})();
