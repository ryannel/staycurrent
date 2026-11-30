// Screenshot every Cache keys figure, each variant, on its settled final frame (reduced motion),
// at desktop and 375 px, light and dark, and report any label outside its drawing.
// Usage: node shoot.cjs <base url> <out dir> [page path]
const { chromium } = require('playwright');
const [base, out, pagePath = '/learn/databases/application-caching/cache-keys/'] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const [w, h] of [[1280, 900], [375, 800]]) for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce', colorScheme: scheme });
    await page.goto(base + pagePath, { waitUntil: 'networkidle' });
    const figs = await page.$$('figure.cache-story');
    for (let i = 0; i < figs.length; i++) {
      const fig = figs[i];
      const buttons = await fig.$$('[data-variant-action]');
      const variants = buttons.length ? buttons : [null];
      for (let v = 0; v < variants.length; v++) {
        if (variants[v]) { await variants[v].click(); await page.waitForTimeout(150); }
        const label = variants[v] ? '-' + (await variants[v].getAttribute('data-variant-action')) : '';
        const name = `fig${i + 1}${label}-${w}-${scheme}.png`;
        await fig.screenshot({ path: `${out}/${name}` });
        const outside = await fig.evaluate(f => {
          const svg = [...f.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
          const r = svg.getBoundingClientRect();
          return [...svg.querySelectorAll('text')].filter(t => {
            const b = t.getBoundingClientRect();
            return b.width && (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1);
          }).map(t => t.textContent);
        });
        report.push({ name, outside });
      }
    }
    const horizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    report.push({ page: `${w}-${scheme}`, horizontalScroll });
    await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(report.filter(r => (r.outside && r.outside.length) || r.page), null, 1));
})();
