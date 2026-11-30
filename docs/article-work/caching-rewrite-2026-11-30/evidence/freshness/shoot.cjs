const { chromium } = require('playwright');
const out = process.argv[2], url = process.argv[3] || 'http://127.0.0.1:4404/learn/databases/application-caching/freshness/';
const only = process.argv[4];
(async () => {
  const browser = await chromium.launch();
  for (const [w, tag] of [[1280, 'desk'], [375, 'm']]) for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce', colorScheme: scheme, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(url);
    const figs = await page.$$('figure');
    for (let i = 0; i < figs.length; i++) {
      const f = figs[i];
      const kind = (await f.getAttribute('data-kind')) || `table${i + 1}`;
      if (only && kind !== only) continue;
      const btns = await f.$$('[data-variant-action]');
      const variants = btns.length ? btns : [null];
      for (let j = 0; j < variants.length; j++) {
        if (variants[j]) { await variants[j].click(); await page.waitForTimeout(150); }
        await f.screenshot({ path: `${out}/${tag}-${scheme}-${i + 1}-${kind}-${j}.png` });
      }
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(tag, scheme, 'horizontal overflow px:', overflow);
    await ctx.close();
  }
  await browser.close();
})();
