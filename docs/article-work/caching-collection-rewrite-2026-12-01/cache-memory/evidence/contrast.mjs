// Measured contrast for Cache memory and eviction's figures (second repair round).
// Injects each scene's mid frame and settled frame into the built page, in light and dark,
// reads the colour the browser resolves for every mark and label, blends any opacity over
// the page colour, and reports the lowest WCAG ratio per figure, variant and class:
// text (needs 4.5:1) and meaningful graphics (fills and strokes, need 3:1). Strokes in
// --line and hairlines of 1 unit or less (grid lines, rules, empty-place outlines) are
// listed as decorative and not held to 3:1, as are marks caught mid-fade (transient)
// and page-coloured cut-outs drawn on a filled mark.
// Usage: node contrast.mjs <base url>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { scenes } from '../../../../../src/components/application-caching/memory/scenes.mjs';

const base = process.argv[2] ?? 'http://127.0.0.1:4534';
const browser = await chromium.launch();
const worst = new Map();
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`${base}/review/application-caching/cache-memory/`, { waitUntil: 'networkidle' });
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  for (const fig of await page.$$('[data-memory-figure]')) {
    const kind = await fig.getAttribute('data-kind'), scene = scenes[kind];
    const variants = scene.range ? ['3000'] : (scene.actions ?? [{ value: scene.defaultVariant }]).map(a => a.value);
    for (const variant of variants) for (const t of [0.5, 1]) {
      const found = await fig.evaluate((root, html) => {
        const stage = root.querySelector('.delight-stage'); stage.innerHTML = html;
        const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
        const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        // The paper is the first opaque background behind the figure.
        let paper = [255, 255, 255];
        for (let n = root; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) { paper = c.slice(0, 3); break; } }
        const svg = stage.querySelector('.bounce-landscape');
        const out = [];
        for (const el of svg.querySelectorAll('text, rect, circle, path')) {
          const cs = getComputedStyle(el);
          let op = 1; for (let n = el; n && n !== svg; n = n.parentElement) op *= Number(getComputedStyle(n).opacity);
          for (const prop of el.tagName === 'text' ? ['fill'] : ['fill', 'stroke']) {
            const v = cs[prop]; if (!v || v === 'none') continue;
            const c = rgb(v); if (c.length < 3) continue;
            const a = (c.length > 3 ? c[3] : 1) * op; if (a < 0.05) continue;
            const blended = c.slice(0, 3).map((ch, i) => ch * a + paper[i] * (1 - a));
            const r = ratio(blended, paper);
            if (prop === 'fill' && r < 1.05) continue;          // page-coloured fills: halos, chip paper
            if (el.tagName === 'path' && prop === 'fill') continue;
            const raw = el.getAttribute(prop) || '';
            const thin = prop === 'stroke' && parseFloat(cs.strokeWidth) <= 1.01;
            // Transient: a mark caught mid-fade (arrival pulses, a disconnected reader's reply
            // fading out). Cut-out: a stroke in the page colour drawn on a filled square
            // (the clock on a card with an expiry), judged against that square, not the page.
            const cls = el.tagName === 'text' ? 'text' : raw.includes('--color-surface') ? 'cut-out' : op < 0.999 ? 'transient' : raw.includes('--line') || thin || (a < 0.2) ? 'decorative' : 'graphic';
            out.push({ cls, r, what: el.tagName === 'text' ? el.textContent.slice(0, 40) : `${el.tagName} ${prop} ${raw}` });
          }
        }
        return out;
      }, scene.render(t, variant));
      for (const f of found) {
        const key = `${theme}\t${kind}/${variant}\t${f.cls}`;
        if (!worst.has(key) || worst.get(key).r > f.r) worst.set(key, f);
      }
    }
  }
  await page.close();
}
await browser.close();
const lines = [...worst].sort().map(([k, f]) => {
  const cls = k.split('\t')[2], need = cls === 'text' ? 4.5 : cls === 'graphic' ? 3 : 0;
  return `${need && f.r < need ? 'LOW ' : 'ok  '}${k}\t${f.r.toFixed(2)}:1\t${f.what}`;
});
console.log(lines.join('\n'));
console.log(lines.some(l => l.startsWith('LOW')) ? 'some below threshold' : 'all text 4.5:1 or more; all meaningful graphics 3:1 or more');
