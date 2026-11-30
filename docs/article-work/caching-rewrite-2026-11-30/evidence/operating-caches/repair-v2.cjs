// Repair v2 checks for Figures 1, 4 and 10: every variant settled and played through at
// 1280 and 375 px in light and dark, controls by keyboard, reduced motion, and overlap
// and overflow measurements. Usage: node repair-v2.cjs <out> <url>
const { chromium } = require('playwright');
const [out, url] = process.argv.slice(2);
const KINDS = { outcomes: [2000, 4500], ramp: [3000, 5500, 8000] };
// Pairs of text boxes in the figure's visible SVG that intersect, and text outside the SVG.
const overlaps = fig => fig.evaluate(f => {
  const svg = [...f.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
  const boxes = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, b: t.getBoundingClientRect() })).filter(o => o.b.width);
  const hit = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].b, b = boxes[j].b;
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit.push(`${boxes[i].s} / ${boxes[j].s}`);
  }
  const r = svg.getBoundingClientRect();
  const outside = boxes.filter(o => o.b.left < r.left - 1 || o.b.right > r.right + 1 || o.b.top < r.top - 1 || o.b.bottom > r.bottom + 1).map(o => o.s);
  return { hit, outside };
});
const progress = (page, kind) => page.$eval(`figure[data-kind="${kind}"]`, f => Number(f.getAttribute('data-progress')));
(async () => {
  const browser = await chromium.launch();
  const log = [];
  for (const width of [1280, 375]) for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: scheme });
    await page.goto(url, { waitUntil: 'networkidle' });
    log.push(`${width} ${scheme}: page scrollWidth ${await page.evaluate(() => document.documentElement.scrollWidth)}`);
    for (const [kind, times] of Object.entries(KINDS)) {
      const fig = await page.$(`figure[data-kind="${kind}"]`);
      await fig.scrollIntoViewIfNeeded();
      const tabs = await fig.$$('[data-variant-action]');
      for (const tab of tabs.length ? tabs : [null]) {
        if (tab) { await tab.focus(); await page.keyboard.press('Space'); }
        const v = tab ? await tab.getAttribute('data-variant-action') : 'only';
        await (await fig.$('[data-replay]')).focus(); await page.keyboard.press('Enter');
        let last = 0;
        for (const ms of times) { await page.waitForTimeout(ms - last); last = ms; await fig.screenshot({ path: `${out}/${kind}-${v}-${width}-${scheme}-${ms}.png` }); }
        for (let i = 0; i < 100 && (await progress(page, kind)) < 1; i++) await page.waitForTimeout(200);
        await page.waitForTimeout(200);
        await fig.screenshot({ path: `${out}/${kind}-${v}-${width}-${scheme}-settled.png` });
        const o = await overlaps(fig);
        log.push(`${width} ${scheme} ${kind} ${v}: variant ${await fig.getAttribute('data-variant')}, aria-pressed ${tab ? await tab.getAttribute('aria-pressed') : '-'}; Replay by Enter, progress ${await progress(page, kind)}; text overlaps [${o.hit.join('; ')}]; outside svg [${o.outside.join('; ')}]`);
      }
      await (await fig.$('[data-replay]')).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
      await (await fig.$('[data-pause]')).focus(); await page.keyboard.press('Space');
      const a = await progress(page, kind); await page.waitForTimeout(1200);
      log.push(`${width} ${scheme} ${kind}: paused by Space at ${a.toFixed(3)}, then ${(await progress(page, kind)).toFixed(3)}`);
      await page.keyboard.press('Space');
    }
    const table = await page.$('figure.oc-evidence');
    await table.scrollIntoViewIfNeeded();
    await table.screenshot({ path: `${out}/table-${width}-${scheme}.png` });
    log.push(`${width} ${scheme} Figure 4: ${await table.evaluate(t => { const s = t.querySelector('.cache-table-scroll'); return `table ${s.scrollWidth} in ${s.clientWidth}, row "${t.querySelectorAll('th[scope=row]')[1].textContent}"`; })}`);
    await page.close();
  }
  for (const width of [1280, 375]) {
    const rm = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await rm.goto(url, { waitUntil: 'networkidle' });
    for (const kind of Object.keys(KINDS)) {
      const fig = await rm.$(`figure[data-kind="${kind}"]`); await fig.scrollIntoViewIfNeeded(); await rm.waitForTimeout(300);
      await fig.screenshot({ path: `${out}/rm-${kind}-${width}.png` });
      log.push(`reduced motion ${width} ${kind}: progress ${await fig.getAttribute('data-progress')}`);
    }
    await rm.close();
  }
  console.log(log.join('\n'));
  await browser.close();
})();
