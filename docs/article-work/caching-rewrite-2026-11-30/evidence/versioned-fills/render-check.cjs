// Rendered check for Versioned cache fills: every figure and tab, light and dark,
// desktop (1280) and phone (375). Final frames via reduced motion, then one animated
// play-through per figure at desktop, plus keyboard operation of the tabs.
// Usage: node render-check.cjs <out dir> [url]
const { chromium } = require('playwright');
const out = process.argv[2];
const url = process.argv[3] || 'http://localhost:4405/learn/databases/application-caching/versioned-fills/';
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const scheme of ['light', 'dark']) for (const width of [1280, 375]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const figs = await page.$$('figure.cache-story');
    for (let i = 0; i < figs.length; i++) {
      const f = figs[i];
      const tabs = await f.$$('[data-variant-action]');
      const names = tabs.length ? await Promise.all(tabs.map(t => t.getAttribute('data-variant-action'))) : ['default'];
      for (let k = 0; k < names.length; k++) {
        if (tabs.length) await tabs[k].click();
        await f.scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await f.screenshot({ path: `${out}/${scheme}-${width}-fig${i + 1}-${names[k]}.png` });
      }
    }
    report.push({ scheme, width, overflow, figures: figs.length });
    await ctx.close();
  }
  // Animated: watch each figure from its first frame to its settled frame.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  const figs = await page.$$('figure.cache-story');
  const anim = [];
  for (let i = 0; i < figs.length; i++) {
    const f = figs[i];
    await f.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    await f.screenshot({ path: `${out}/anim-fig${i + 1}-early.png` });
    let progress = 0;
    for (let w = 0; w < 40 && progress < 1; w++) { await page.waitForTimeout(500); progress = Number(await f.getAttribute('data-progress')); }
    const pauseHidden = await f.$eval('[data-pause]', b => b.hidden);
    await f.screenshot({ path: `${out}/anim-fig${i + 1}-settled.png` });
    // Keyboard: focus the last tab and press Enter.
    const tabs = await f.$$('[data-variant-action]');
    let keyboard = null;
    if (tabs.length) {
      await tabs[tabs.length - 1].focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(200);
      keyboard = { pressed: await tabs[tabs.length - 1].getAttribute('aria-pressed'), variant: await f.getAttribute('data-variant') };
      await f.$eval('[data-replay]', b => b.focus());
      await page.keyboard.press('Enter');
    }
    anim.push({ figure: i + 1, settled: progress, pauseHiddenWhenDone: pauseHidden, keyboard });
  }
  report.push({ animated: anim });
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})();
