// Measured contrast for "Deciding what and where to cache", second repair.
// Loads the built page with reduced motion (settled frames), selects every variant of every
// figure, and measures computed colours, opacity included, against the page background:
// text against 4.5:1, and every mark colour (stroke or fill) against the background and
// against the miss colour, so that nothing else can be taken for a miss.
// Usage: PLAYWRIGHT_PATH=… node contrast.mjs <base url>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:4532';
const browser = await chromium.launch();
let failures = 0;
for (const theme of ['light', 'dark']) {
  for (const width of [1280, 375]) {
    const page = await (await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' })).newPage();
    await page.goto(`${base}/review/application-caching/cache-benefits/`, { waitUntil: 'networkidle' });
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    const figs = await page.$$('[data-benefits-figure]');
    for (const fig of figs) {
      const kind = await fig.getAttribute('data-kind');
      const buttons = await fig.$$('[data-variant-action]');
      const runs = buttons.length ? buttons : [null];
      for (const b of runs) {
        if (b) { await b.evaluate(el => el.click()); await page.waitForTimeout(150); }
        const variant = b ? await b.getAttribute('data-variant-action') : '-';
        const r = await fig.evaluate((root, small) => {
          const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
          const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
          const ratio = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
          // The page colour behind the figure: the nearest ancestor with an opaque background.
          let bg = null;
          for (let e = root; e && !bg; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.99) bg = c; }
          bg ??= parse(getComputedStyle(document.documentElement).backgroundColor);
          const blend = (c, a) => ({ r: c.r * a + bg.r * (1 - a), g: c.g * a + bg.g * (1 - a), b: c.b * a + bg.b * (1 - a) });
          const op = el => { let o = 1; for (let e = el; e && e.tagName !== 'svg'; e = e.parentElement) o *= +(getComputedStyle(e).opacity); return o; };
          const svg = root.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
          const probe = svg.querySelector('text');
          const old = probe.style.color;
          probe.style.color = 'var(--miss)';
          const miss = parse(getComputedStyle(probe).color);
          probe.style.color = old;
          const texts = [], marks = {};
          for (const t of svg.querySelectorAll('text')) {
            if (!t.textContent.trim()) continue;
            const c = parse(getComputedStyle(t).fill), o = op(t) * c.a;
            if (o < 0.5) continue;
            texts.push({ s: t.textContent, ratio: ratio(blend(c, o), bg) });
          }
          for (const el of svg.querySelectorAll('path,circle,rect')) {
            const cs = getComputedStyle(el);
            for (const prop of ['stroke', 'fill']) {
              const v = cs[prop];
              if (!v || v === 'none' || v.startsWith('url')) continue;
              const c = parse(v), o = op(el) * c.a * (prop === 'fill' ? +cs.fillOpacity : +cs.strokeOpacity);
              if (o < 0.05) continue;
              const k = `${prop} ${v} @${o.toFixed(2)}`;
              if (marks[k]) continue;
              const blended = blend(c, o);
              marks[k] = { ratio: +ratio(blended, bg).toFixed(2), vsMiss: +ratio(blended, miss).toFixed(2) };
            }
          }
          return { texts, marks };
        }, width < 600);
        for (const t of r.texts) if (t.ratio < 4.5) { failures++; console.log(`TEXT FAIL ${theme} ${width} ${kind}/${variant}: "${t.s}" ${t.ratio.toFixed(2)}`); }
        for (const [k, m] of Object.entries(r.marks)) console.log(`mark ${theme} ${width} ${kind}/${variant}: ${k} bg ${m.ratio} vs-miss ${m.vsMiss}`);
      }
    }
  }
}
console.log(`${failures} text contrast failures`);
await browser.close();
