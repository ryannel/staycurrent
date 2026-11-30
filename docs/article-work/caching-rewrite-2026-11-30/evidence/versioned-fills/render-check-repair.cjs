// Rendered check for Versioned cache fills after the repair (30 November 2026): every
// figure and tab, light and dark, desktop (1280) and phone (375). Settled frames under
// reduced motion, with a check that no two labels, and no two chips, in the visible drawing
// overlap, and that nothing overflows. Then one animated play-through per figure at desktop,
// and every tab, Pause and Replay pressed from the keyboard, in both themes.
// Usage: node render-check-repair.cjs <out dir> [url]
const { chromium } = require('playwright');
const out = process.argv[2];
const url = process.argv[3] || 'http://127.0.0.1:4416/learn/databases/application-caching/versioned-fills/';
const overlaps = () => {
  const result = [];
  const clash = (p, q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1;
  document.querySelectorAll('figure.cache-story').forEach((fig, i) => {
    const svg = [...fig.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
    const texts = [...svg.querySelectorAll('text')].map(t => ({ t: t.textContent, b: t.getBoundingClientRect() }));
    for (let a = 0; a < texts.length; a++) for (let b = a + 1; b < texts.length; b++) {
      if (clash(texts[a].b, texts[b].b)) result.push({ figure: i + 1, a: texts[a].t, b: texts[b].t });
    }
    // Chips only: pulses are transient and absent from settled frames.
    const rects = [...svg.querySelectorAll('rect')].map(r => r.getBoundingClientRect()).filter(r => r.width > 0);
    for (let a = 0; a < rects.length; a++) for (let b = a + 1; b < rects.length; b++) {
      if (clash(rects[a], rects[b])) result.push({ figure: i + 1, chips: [Math.round(rects[a].left), Math.round(rects[b].left)] });
    }
    const fr = fig.getBoundingClientRect(), sr = svg.getBoundingClientRect();
    if (sr.right > fr.right + 1 || sr.left < fr.left - 1) result.push({ figure: i + 1, overflow: true });
  });
  return result;
};
(async () => {
  const browser = await chromium.launch();
  const report = { settled: [], animated: [], keyboard: [] };
  for (const scheme of ['light', 'dark']) for (const width of [1280, 375]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const figs = await page.$$('figure.cache-story');
    const problems = [];
    for (let i = 0; i < figs.length; i++) {
      const f = figs[i];
      const tabs = await f.$$('[data-variant-action]');
      const names = tabs.length ? await Promise.all(tabs.map(t => t.getAttribute('data-variant-action'))) : ['default'];
      for (let k = 0; k < names.length; k++) {
        if (tabs.length) await tabs[k].click();
        await f.scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
        await f.screenshot({ path: `${out}/${scheme}-${width}-fig${i + 1}-${names[k]}.png` });
        const found = (await page.evaluate(overlaps)).filter(p => p.figure === i + 1);
        if (found.length) problems.push({ variant: names[k], found });
      }
    }
    report.settled.push({ scheme, width, pageOverflow, figures: figs.length, problems });
    await ctx.close();
  }
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    const figs = await page.$$('figure.cache-story');
    for (let i = 0; i < figs.length; i++) {
      const f = figs[i];
      await f.scrollIntoViewIfNeeded();
      if (scheme === 'light') {
        await page.waitForTimeout(1200);
        await f.screenshot({ path: `${out}/anim-fig${i + 1}-early.png` });
        let progress = 0;
        for (let w = 0; w < 40 && progress < 1; w++) { await page.waitForTimeout(500); progress = Number(await f.getAttribute('data-progress')); }
        const pauseHidden = await f.$eval('[data-pause]', b => b.hidden);
        await f.screenshot({ path: `${out}/anim-fig${i + 1}-settled.png` });
        report.animated.push({ figure: i + 1, settled: progress, pauseHiddenWhenDone: pauseHidden });
      }
      const tabs = await f.$$('[data-variant-action]');
      const results = [];
      for (const [n, c] of tabs.entries()) {
        await c.focus();
        const focusVisible = await page.evaluate(el => document.activeElement === el && getComputedStyle(el).outlineStyle !== 'none', c);
        const key = n % 2 ? 'Space' : 'Enter';
        await page.keyboard.press(key);
        await page.waitForTimeout(150);
        results.push({ label: (await c.textContent()).trim(), key, focusVisible,
          ariaPressed: await c.getAttribute('aria-pressed'), variant: await f.getAttribute('data-variant') });
      }
      await f.$eval('[data-replay]', b => b.focus());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      const pause = await f.$('[data-pause]');
      let pauseLabel = null, resumed = null;
      if (pause && !(await pause.evaluate(b => b.hidden))) {
        await pause.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
        pauseLabel = (await pause.textContent()).trim();
        await page.keyboard.press('Enter'); await page.waitForTimeout(150);
        resumed = (await pause.textContent()).trim();
      }
      report.keyboard.push({ scheme, figure: i + 1, tabs: results, replayThenPause: pauseLabel, thenResume: resumed });
    }
    await ctx.close();
  }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  let reached = 0;
  for (let n = 0; n < 400; n++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.closest('figure.cache-story') != null)) reached++;
  }
  report.tabStopsInFigures = reached;
  await browser.close();
  console.log(JSON.stringify(report, null, 1));
})();
