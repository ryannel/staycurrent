// Rendered checks for the Redis article's figures: every variant played to its settled
// frame in light and dark, desktop and 375 px; keyboard operation; reduced motion;
// text outside the drawing and overlapping labels inside each SVG.
// Usage: NODE_PATH=<global node_modules> node render-check.cjs <output dir> (site served on :4414)
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const URL = process.argv[3] ?? 'http://127.0.0.1:4414/learn/databases/application-caching/redis/';

(async () => {
  const browser = await chromium.launch();
  const report = { url: URL, runs: [] };
  const combos = [['light', 1280], ['dark', 1280], ['light', 375], ['dark', 375]];
  await Promise.all(combos.map(async ([theme, width]) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
    await ctx.addInitScript(t => localStorage.setItem('staycurrent-theme', t), theme);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(URL, { waitUntil: 'networkidle' });
    const run = { theme, width, errors, figures: [] };
    run.horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const figs = await page.$$('[data-cache-story][data-group="art-redis"]');
    for (let i = 0; i < figs.length; i++) {
      const fig = figs[i];
      await fig.scrollIntoViewIfNeeded();
      const info = { index: i + 1, variants: [] };
      for (const b of await fig.$$('[data-variant-action]')) {
        const v = await b.getAttribute('data-variant-action');
        await b.click();
        await page.waitForTimeout(400);
        const mid = Number(await fig.getAttribute('data-progress'));
        await page.waitForFunction(el => Number(el.dataset.progress) >= 1, fig, { timeout: 20000 });
        const svg = await fig.$(width < 600 ? 'svg.story-portrait' : 'svg.story-landscape');
        const geo = await svg.evaluate(s => {
          const vb = s.viewBox.baseVal, outside = [], overlaps = [];
          const texts = [...s.querySelectorAll('text')].map(t => ({ t: t.textContent, b: t.getBBox() }));
          for (const { t, b } of texts) if (b.x < -1 || b.y < -1 || b.x + b.width > vb.width + 1 || b.y + b.height > vb.height + 1) outside.push(t);
          for (let a = 0; a < texts.length; a++) for (let c = a + 1; c < texts.length; c++) {
            const p = texts[a].b, q = texts[c].b;
            const ix = Math.min(p.x + p.width, q.x + q.width) - Math.max(p.x, q.x);
            const iy = Math.min(p.y + p.height, q.y + q.height) - Math.max(p.y, q.y);
            if (ix > 2 && iy > 2) overlaps.push(texts[a].t + ' / ' + texts[c].t);
          }
          return { outside, overlaps, scale: Math.round(s.getBoundingClientRect().width / vb.width * 100) / 100 };
        });
        const file = `fig${i + 1}-${v}-${theme}-${width}.png`;
        await fig.screenshot({ path: `${OUT}/${file}` });
        info.variants.push({ variant: v, progressAfter400ms: mid, settled: true, ...geo, screenshot: file });
      }
      run.figures.push(info);
    }
    if (theme === 'light' && width === 1280) {
      run.keyboard = [];
      for (const fig of figs) {
        await fig.scrollIntoViewIfNeeded();
        const second = await fig.$('[data-variant-action]:nth-child(2)');
        await second.focus(); await page.keyboard.press('Enter');
        const pressed = await second.getAttribute('aria-pressed');
        await page.waitForTimeout(300);
        const pause = await fig.$('[data-pause]');
        await pause.focus(); await page.keyboard.press('Enter');
        const pausedLabel = (await pause.textContent()).trim();
        const p1 = await fig.getAttribute('data-progress'); await page.waitForTimeout(600);
        const p2 = await fig.getAttribute('data-progress');
        await page.keyboard.press('Enter');
        const replay = await fig.$('[data-replay]');
        await page.keyboard.press('Tab');
        const replayFocused = await replay.evaluate(el => document.activeElement === el);
        await page.keyboard.press('Enter'); await page.waitForTimeout(150);
        const p3 = Number(await fig.getAttribute('data-progress'));
        const outline = await replay.evaluate(el => getComputedStyle(el).outlineStyle);
        run.keyboard.push({ figure: run.keyboard.length + 1, variantPressedByEnter: pressed, pausedLabel, heldWhilePaused: p1 === p2, tabReachesReplay: replayFocused, restartedProgress: p3, focusOutline: outline });
      }
    }
    report.runs.push(run);
    await ctx.close();
  }));
  const rm = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const pg = await rm.newPage();
  await pg.goto(URL, { waitUntil: 'networkidle' });
  report.reducedMotionProgress = await pg.$$eval('[data-cache-story][data-group="art-redis"]', els => els.map(e => e.dataset.progress));
  await browser.close();
  fs.writeFileSync(`${OUT}/render-check.json`, JSON.stringify(report, null, 1) + '\n');
  for (const r of report.runs) {
    console.log(r.theme, r.width, 'errors', r.errors.length, 'overflow', r.horizontalOverflow);
    for (const f of r.figures) for (const v of f.variants) if (v.outside.length || v.overlaps.length) console.log('  fig', f.index, v.variant, JSON.stringify(v.outside), JSON.stringify(v.overlaps));
    if (r.keyboard) for (const k of r.keyboard) console.log('keyboard', JSON.stringify(k));
  }
  console.log('reduced motion', JSON.stringify(report.reducedMotionProgress));
})();
