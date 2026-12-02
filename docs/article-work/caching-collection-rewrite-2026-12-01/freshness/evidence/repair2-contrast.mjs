// Measured contrast for Freshness and invalidation's figures on the built preview page.
// Draws each scene's settled frame (and a mid frame) in light and dark, reads the computed
// colour and opacity of every text, chip outline, bar, track and connector, blends the
// opacity over the page background, and reports WCAG ratios: text against 4.5:1, marks
// that carry meaning against 3:1. Lane baselines and the light role-to-role paths
// (--line, the house style's decorative connector) are reported separately.
// Usage: node repair2-contrast.mjs <base url>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { scenes } from '../../../../../src/components/application-caching/freshness/scenes.mjs';
const base = process.argv[2] ?? 'http://localhost:4533';
const browser = await chromium.launch();
const worst = {};
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`${base}/review/application-caching/freshness/`, { waitUntil: 'networkidle' });
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  const fig = await page.$('[data-fresh-figure]');
  for (const [kind, scene] of Object.entries(scenes)) {
    for (const { value } of scene.actions ?? [{ value: scene.defaultVariant }]) {
      for (const t of [0.6, 1]) {
        const found = await fig.evaluate((root, html) => {
          const stage = root.querySelector('.delight-stage');
          stage.innerHTML = html;
          const svg = stage.querySelector('.bounce-landscape');
          const rgb = s => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          const probe = document.createElement('div'); probe.style.background = 'var(--color-surface)'; svg.appendChild(probe);
          const bg = rgb(getComputedStyle(probe).backgroundColor); probe.remove();
          const lum = c => { const l = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
          const ratio = (c, a) => { const m = c.map((v, i) => v * a + bg[i] * (1 - a)); const [x, y] = [lum(m), lum(bg)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
          const opacity = el => { let a = 1; for (let e = el; e && e !== svg; e = e.parentElement) a *= Number(getComputedStyle(e).opacity); return a; };
          const out = [];
          for (const el of svg.querySelectorAll('text')) {
            if (!el.textContent.trim()) continue;
            out.push({ kind: 'text', what: el.textContent, r: ratio(rgb(getComputedStyle(el).fill), opacity(el)) });
          }
          for (const el of svg.querySelectorAll('path, rect, circle, ellipse')) {
            const cs = getComputedStyle(el);
            const raw = el.getAttribute('stroke') || el.getAttribute('fill') || '';
            if (raw.includes('--color-surface') && !el.getAttribute('stroke')) continue;
            const useStroke = cs.stroke !== 'none' && el.getAttribute('stroke');
            const colour = useStroke ? cs.stroke : cs.fill;
            if (!colour || colour === 'none') continue;
            const decorative = (el.getAttribute('stroke') || '').includes('--line');
            const a = opacity(el);
            if (a < 0.05) continue;
            // The arrival pulse is a fading ring, the one flourish; it carries no meaning.
            if (el.tagName === 'circle' && el.getAttribute('fill') === 'none' && a < 1) continue;
            out.push({ kind: decorative ? 'decorative' : 'graphic', what: `${el.tagName} ${el.getAttribute('stroke') || el.getAttribute('fill')}${a < 1 ? ` @${a.toFixed(2)}` : ''}`, r: ratio(rgb(colour), a) });
          }
          out.push({ kind: 'background', what: bg.join(','), r: 99 });
          return out;
        }, scene.render(t, value));
        for (const f of found) {
          const key = `${theme} ${f.kind}`;
          if (!worst[key] || f.r < worst[key].r) worst[key] = { ...f, where: `${kind}/${value} t=${t}` };
          const limit = f.kind === 'text' ? 4.5 : f.kind === 'graphic' ? 3 : 0;
          if (f.r < limit) console.log(`below ${limit}: ${theme} ${kind}/${value} t=${t} ${f.kind} ${f.what} ${f.r.toFixed(2)}`);
        }
      }
    }
  }
  await page.close();
}
await browser.close();
for (const [k, v] of Object.entries(worst)) console.log(`lowest ${k}: ${v.r.toFixed(2)}:1 (${v.what}, ${v.where})`);
