// Render figures from the running dev server and report label collisions.
// usage: node fig.mjs <outdir> <figure numbers comma> [variants as n=v1|v2;...] [mid ms list]
import { createRequire } from 'node:module';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const [,, out = '.', figs = '5', variantSpec = '', midSpec = ''] = process.argv;
const URL = process.env.URL ?? 'http://127.0.0.1:4412/learn/databases/application-caching/';
const variants = Object.fromEntries(variantSpec.split(';').filter(Boolean).map(s => { const [n, v] = s.split('='); return [n, v.split('|')]; }));
const mids = midSpec ? midSpec.split(',').map(Number) : [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const report = [];
for (const scheme of ['light', 'dark']) for (const width of [1280, 375]) {
  for (const motion of ['reduce', ...(mids.length ? ['no-preference'] : [])]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: motion });
    await page.goto(URL, { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    report.push(`${scheme} ${width} overflow=${overflow}`);
    for (const n of figs.split(',').map(Number)) {
      const fig = page.locator('figure.bounce-figure').nth(n - 1);
      for (const v of variants[n] ?? ['default']) {
        if (v !== 'default') await fig.locator(`[data-variant-action="${v}"]`).click();
        await fig.scrollIntoViewIfNeeded();
        const shots = motion === 'reduce' ? [['settled', 300]] : mids.map(ms => [`t${ms}`, ms]);
        let last = 0;
        if (motion !== 'reduce') { await fig.locator('[data-replay]').click().catch(() => {}); }
        for (const [tag, ms] of shots) {
          await page.waitForTimeout(ms - last); last = ms;
          await fig.screenshot({ path: `${out}/${scheme}-${width}-f${n}-${v}-${tag}.png` });
          const hits = await fig.evaluate(root => {
            const svg = [...root.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
            const r = e => e.getBoundingClientRect();
            const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && getComputedStyle(t).opacity !== '0').map(t => ({ e: t, b: r(t), s: t.textContent }));
            const straight = [...svg.querySelectorAll('path')].filter(p => /^[MHVL0-9.\s-]+$/.test(p.getAttribute('d'))).map(p => ({ b: r(p), s: p.getAttribute('d').slice(0, 30) }));
            const rects = [...svg.querySelectorAll('g > rect')].map(x => ({ e: x, b: r(x) }));
            const ov = (a, b, pad = 0) => a.left < b.right - pad && b.left < a.right - pad && a.top < b.bottom - pad && b.top < a.bottom - pad;
            // Glyph boxes include descender space; shrink a little so touching is not a hit.
            const shrink = b => ({ left: b.left + 1, right: b.right - 1, top: b.top + b.height * 0.22, bottom: b.bottom - b.height * 0.18 });
            const out = [];
            texts.forEach((a, i) => texts.slice(i + 1).forEach(b => { if (ov(shrink(a.b), shrink(b.b))) out.push(`text/text "${a.s}" x "${b.s}"`); }));
            texts.filter(a => !a.e.parentNode.querySelector(':scope > rect')).forEach(a => straight.forEach(p => { if (ov(shrink(a.b), p.b)) out.push(`text/path "${a.s}" x ${p.s}`); }));
            texts.forEach(a => rects.forEach(x => { if (x.e.parentNode !== a.e.parentNode && ov(shrink(a.b), x.b)) out.push(`text/rect "${a.s}"`); }));
            return out;
          });
          report.push(`  f${n} ${v} ${tag}: ${hits.length ? hits.join(' | ') : 'clear'}`);
        }
      }
    }
    await page.close();
  }
}
await browser.close();
console.log(report.join('\n'));
