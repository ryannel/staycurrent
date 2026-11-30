// Rendered check for the third repair (30 November 2026, collection findings): Figures 1 to 7
// every tab, light and dark, 1280 and 375 px. For each tab, chosen by keyboard
// (focus, then Enter or Space), playback is watched from the first frame to the settled
// frame, then the settled frame is checked for overlapping labels and chips, labels on
// chips, and overflow. Pause and Resume are pressed from the keyboard on each figure,
// and settled frames are rechecked under reduced motion. Each chip's computed outline
// colour is recorded, to confirm the introduction's race colours resolve in both themes.
// Usage: NODE_PATH=$(npm root -g) node render-check-repair3.cjs <out dir> [url]
const { chromium } = require('playwright');
const out = process.argv[2];
const url = process.argv[3] || 'http://127.0.0.1:4435/learn/databases/application-caching/versioned-fills/';
const changed = [1, 2, 3, 4, 5, 6, 7];
const inspect = n => {
  const fig = document.querySelectorAll('figure.cache-story')[n - 1];
  const result = [];
  const clash = (p, q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1;
  const inside = (p, q) => p.left >= q.left - 1 && p.right <= q.right + 1 && p.top >= q.top - 1 && p.bottom <= q.bottom + 1;
  const svg = [...fig.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
  const texts = [...svg.querySelectorAll('text')].map(t => ({ t: t.textContent, b: t.getBoundingClientRect() }));
  const rects = [...svg.querySelectorAll('rect')].map(r => r.getBoundingClientRect()).filter(r => r.width > 0);
  for (let a = 0; a < texts.length; a++) for (let b = a + 1; b < texts.length; b++) {
    if (clash(texts[a].b, texts[b].b)) result.push({ text: [texts[a].t, texts[b].t] });
  }
  for (let a = 0; a < rects.length; a++) for (let b = a + 1; b < rects.length; b++) {
    if (clash(rects[a], rects[b])) result.push({ chips: [Math.round(rects[a].left), Math.round(rects[b].left)] });
  }
  for (const t of texts) for (const r of rects) {
    if (clash(t.b, r) && !inside(t.b, r)) result.push({ labelOnChip: t.t });
  }
  const fr = fig.getBoundingClientRect(), sr = svg.getBoundingClientRect();
  if (sr.right > fr.right + 1 || sr.left < fr.left - 1) result.push({ overflow: true });
  for (const t of texts) if (t.b.right > window.innerWidth || t.b.left < 0) result.push({ offscreen: t.t });
  // The race colours as rendered: each chip outline's computed colour, by its label.
  const colours = {};
  for (const g of svg.querySelectorAll('g')) {
    const r = g.querySelector('rect'), t = g.querySelector('text');
    if (!r || !t) continue;
    const c = getComputedStyle(r).stroke;
    if (!c || c === 'none') result.push({ unresolvedColour: t.textContent });
    (colours[c] ??= new Set()).add(t.textContent);
  }
  return { problems: result, rows: texts.length, colours: Object.fromEntries(Object.entries(colours).map(([k, v]) => [k, [...v]])) };
};
(async () => {
  const browser = await chromium.launch();
  const report = { played: [], reduced: [], pause: [] };
  for (const scheme of ['light', 'dark']) for (const width of [1280, 375]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const figs = await page.$$('figure.cache-story');
    for (const n of changed) {
      const f = figs[n - 1];
      await f.scrollIntoViewIfNeeded();
      const tabs = await f.$$('[data-variant-action]');
      const count = Math.max(tabs.length, 1);
      for (let k = 0; k < count; k++) {
        let key = null, ariaPressed = null, focusVisible = null;
        if (tabs.length) {
          await tabs[k].focus();
          focusVisible = await page.evaluate(el => document.activeElement === el && getComputedStyle(el).outlineStyle !== 'none', tabs[k]);
          key = k % 2 ? 'Space' : 'Enter';
          await page.keyboard.press(key);
        } else {
          await f.$eval('[data-replay]', b => b.focus());
          key = 'Enter';
          await page.keyboard.press(key);
        }
        await f.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        const early = Number(await f.getAttribute('data-progress'));
        let progress = early;
        for (let w = 0; w < 50 && progress < 1; w++) { await page.waitForTimeout(400); progress = Number(await f.getAttribute('data-progress')); }
        await page.waitForTimeout(200);
        const variant = await f.getAttribute('data-variant');
        if (tabs.length) ariaPressed = await tabs[k].getAttribute('aria-pressed');
        const pauseHidden = await f.$eval('[data-pause]', b => b.hidden);
        const check = await page.evaluate(inspect, n);
        await f.screenshot({ path: `${out}/${scheme}-${width}-fig${n}-${variant}.png` });
        report.played.push({ scheme, width, figure: n, variant, key, focusVisible, ariaPressed, early, settled: progress, pauseHidden, problems: check.problems, colours: check.colours });
      }
      // Pause and Resume by keyboard, mid-play.
      await f.$eval('[data-replay]', b => b.focus());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(800);
      const pause = await f.$('[data-pause]');
      await pause.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      const label = (await pause.textContent()).trim();
      const held = Number(await f.getAttribute('data-progress'));
      await page.waitForTimeout(800);
      const still = Number(await f.getAttribute('data-progress'));
      await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      report.pause.push({ scheme, width, figure: n, afterPause: label, frozen: held === still, afterResume: (await pause.textContent()).trim() });
    }
    report.played.push({ scheme, width, pageOverflow });
    await ctx.close();
    const rctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
    const rpage = await rctx.newPage();
    await rpage.goto(url, { waitUntil: 'networkidle' });
    const rfigs = await rpage.$$('figure.cache-story');
    for (const n of changed) {
      const f = rfigs[n - 1];
      const tabs = await f.$$('[data-variant-action]');
      for (let k = 0; k < Math.max(tabs.length, 1); k++) {
        if (tabs.length) await tabs[k].click();
        await f.scrollIntoViewIfNeeded();
        await rpage.waitForTimeout(200);
        const check = await rpage.evaluate(inspect, n);
        report.reduced.push({ scheme, width, figure: n, variant: await f.getAttribute('data-variant'), progress: Number(await f.getAttribute('data-progress')), problems: check.problems });
      }
    }
    await rctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(report, null, 1));
})();
