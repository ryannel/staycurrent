// Screenshot every figure and variant of Cache memory and eviction at desktop and 375 px,
// light and dark, at its settled final frame (reduced motion shows it), and report text
// labels that overlap one another or leave the drawing.
// Usage: NODE_PATH=/opt/node22/lib/node_modules node shoot.cjs <base url> <out dir>
const { chromium } = require('playwright');
const [base, out] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const [w, h, tag] of [[1280, 900, 'desktop'], [375, 800, 'phone']]) {
    for (const scheme of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto(base + '/learn/databases/application-caching/cache-memory/');
      const figs = await page.$$('figure.mem-figure');
      for (let i = 0; i < figs.length; i++) {
        const fig = figs[i];
        const kind = await fig.getAttribute('data-kind');
        const tabs = await fig.$$('[data-variant-action]');
        const values = tabs.length ? await Promise.all(tabs.map(b => b.getAttribute('data-variant-action'))) : ['story'];
        for (let j = 0; j < values.length; j++) {
          if (tabs.length) await tabs[j].click();
          await page.waitForTimeout(150);
          await fig.scrollIntoViewIfNeeded();
          await fig.screenshot({ path: `${out}/${i + 1}-${kind}-${values[j]}-${tag}-${scheme}.png` });
          const found = await fig.evaluate(el => {
            const svg = [...el.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
            const boxes = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
            const hits = [];
            for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
              const A = boxes[a].r, B = boxes[b].r;
              const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left), oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
              if (ox > 2 && oy > 3) hits.push(`${boxes[a].t} / ${boxes[b].t}`);
            }
            const vb = svg.getBoundingClientRect();
            const shapes = [...svg.querySelectorAll('rect')].map(r => ({ t: 'rect', r: r.getBoundingClientRect() }));
            const outside = boxes.concat(shapes).filter(b => b.r.left < vb.left - 2 || b.r.right > vb.right + 2 || b.r.bottom > vb.bottom + 4).map(b => b.t);
            return { hits, outside };
          });
          if (found.hits.length || found.outside.length) report.push({ kind, variant: values[j], tag, scheme, ...found });
        }
      }
      await page.close();
    }
  }
  // Motion and keyboard: watch each figure play in light at desktop, then use its controls by keyboard.
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base + '/learn/databases/application-caching/cache-memory/');
  const figs = await page.$$('figure.mem-figure');
  for (let i = 0; i < figs.length; i++) {
    const fig = figs[i], kind = await fig.getAttribute('data-kind');
    await fig.scrollIntoViewIfNeeded();
    const progress = [];
    for (const ms of [600, 2500]) {
      await page.waitForTimeout(ms);
      await fig.screenshot({ path: `${out}/motion-${i + 1}-${kind}-${progress.length}.png` });
      progress.push(await fig.getAttribute('data-progress'));
    }
    const tabs = await fig.$$('[data-variant-action]');
    let keyboard = 'no tabs';
    if (tabs.length > 1) {
      await tabs[1].focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
      keyboard = `aria-pressed ${await tabs[1].getAttribute('aria-pressed')} after Enter on "${await tabs[1].textContent()}"`;
    }
    const pause = await fig.$('[data-pause]');
    let pauseLabel = 'hidden';
    if (await pause.isVisible()) { await pause.focus(); await page.keyboard.press('Enter'); pauseLabel = await pause.textContent(); await page.keyboard.press('Enter'); }
    await (await fig.$('[data-replay]')).focus(); await page.keyboard.press('Enter');
    report.push({ kind, progress, keyboard, pauseLabel });
  }
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})();
