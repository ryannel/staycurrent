// Mid-animation frames of Figures 6 and 8, overlap check while playing, and Tab/Space use.
const { chromium } = require('playwright');
const [base, out] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(); const rep = [];
  for (const [w, tag] of [[1280, 'desktop'], [375, 'phone']]) for (const scheme of ['light', 'dark']) {
    const page = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme });
    await page.goto(base + '/learn/databases/application-caching/cache-memory/');
    for (const [kind, variant] of [['policy', 'noeviction'], ['replay', 'lfu']]) {
      const fig = await page.$(`figure[data-kind="${kind}"]`);
      await fig.scrollIntoViewIfNeeded();
      await (await fig.$(`[data-variant-action="${variant}"]`)).click();
      for (const ms of [1200, 1500, 2500, 4000]) {
        await page.waitForTimeout(ms === 1200 ? ms : ms - 1200 > 0 ? 300 : 0);
        const found = await fig.evaluate(el => {
          const svg = [...el.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
          const bx = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
          const hits = [];
          for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const A = bx[i].r, B = bx[j].r; if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 2 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 3) hits.push(bx[i].t + ' / ' + bx[j].t); }
          return hits;
        });
        if (found.length) rep.push({ kind, variant, tag, scheme, ms, found });
      }
      await fig.screenshot({ path: `${out}/mid-${kind}-${variant}-${tag}-${scheme}.png` });
    }
    if (tag === 'desktop' && scheme === 'light') {
      // Tab through Figure 7's controls and choose with Space.
      const fig = await page.$('figure[data-kind="work"]'); await fig.scrollIntoViewIfNeeded();
      await (await fig.$('[data-variant-action="limit"]')).focus();
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => document.activeElement.textContent);
      await page.keyboard.press('Space'); await page.waitForTimeout(150);
      const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      rep.push({ keyboard: `Tab moved to "${focused}", Space set aria-pressed=${await (await fig.$('[data-variant-action="perkib"]')).getAttribute('aria-pressed')}, focus outline ${outline}` });
    }
    await page.close();
  }
  console.log(JSON.stringify(rep, null, 1)); await b.close();
})();
