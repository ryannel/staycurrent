// Rendered figure check for the second repair of Freshness and invalidation.
// Draws frames of each scene and variant inside a figure on the built preview page, at
// 1280 px and 375 px, light and dark; writes contact sheets and settled frames; and
// reports labels that overlap, leave the drawing, or are crossed by a path, and text
// drawn below 13 CSS px on the phone layout.
// Usage: node repair2-frames.mjs <base url> <output dir|-> [kind ...]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sharp = require('sharp');
import { scenes } from '../../../../../src/components/application-caching/freshness/scenes.mjs';

const [base = 'http://localhost:4533', out = '-', ...only] = process.argv.slice(2);
const FRAMES = [0.1, 0.25, 0.4, 0.55, 0.7, 0.8, 0.9, 0.95, 1];
const kinds = Object.keys(scenes).filter(k => !only.length || only.includes(k));
const issues = [];
const browser = await chromium.launch();
for (const width of [1280, 375]) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(`${base}/review/application-caching/freshness/`, { waitUntil: 'networkidle' });
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    const fig = await page.$('[data-fresh-figure]');
    for (const kind of kinds) {
      const scene = scenes[kind];
      const variants = (scene.actions ?? [{ value: scene.defaultVariant }]).map(a => a.value);
      for (const variant of variants) {
        const tiles = [];
        for (const t of FRAMES) {
          const html = scene.render(t, variant);
          const found = await fig.evaluate((root, { html, small, settled }) => {
            const stage = root.querySelector('.delight-stage');
            stage.innerHTML = html;
            const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
            const box = svg.getBoundingClientRect();
            const labels = [];
            for (const e of svg.querySelectorAll('text')) {
              if (!e.textContent.trim()) continue;
              const g = e.parentElement;
              const rect = g.tagName === 'g' && g.querySelector(':scope > rect[rx="7"]');
              labels.push({ s: e.textContent, r: (rect || e).getBoundingClientRect(), chip: !!rect, px: e.getBoundingClientRect().height, size: parseFloat(getComputedStyle(e).fontSize) * box.width / svg.viewBox.baseVal.width });
            }
            const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            const problems = [];
            for (let i = 0; i < labels.length; i++) {
              const a = labels[i];
              if (a.r.left < box.left - 2 || a.r.right > box.right + 2 || a.r.top < box.top - 2 || a.r.bottom > box.bottom + 2) problems.push(`outside drawing: "${a.s}"`);
              for (let j = i + 1; j < labels.length; j++) if (hit(a.r, labels[j].r)) problems.push(`overlap: "${a.s}" / "${labels[j].s}"`);
              if (small && settled && a.size < 12.95) problems.push(`small text ${a.size.toFixed(1)}px: "${a.s}"`);
            }
            if (settled) {
              // Paths that cross a label: sample each drawn path (not chip outlines).
              for (const p of svg.querySelectorAll('path')) {
                const len = p.getTotalLength(), m = p.getScreenCTM();
                const bb = p.getBBox();
                const horizontal = bb.height < 1;
                for (const a of labels) {
                  if (a.chip && horizontal) continue; // chips sit on their lanes
                  const r = a.r;
                  for (let d = 0; d <= len; d += 2) {
                    const q = p.getPointAtLength(d), x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
                    if (x > r.left + 1 && x < r.right - 1 && y > r.top + 2 && y < r.bottom - 2) { problems.push(`path crosses: "${a.s}"`); break; }
                  }
                }
              }
            }
            return problems;
          }, { html, small: width < 600, settled: t === 1 });
          for (const p of found) issues.push(`${kind}/${variant} ${width}px ${theme} t=${t}: ${p}`);
          if (out !== '-') tiles.push(await (await fig.$('.delight-stage')).screenshot());
        }
        if (out === '-') continue;
        await sharp(tiles.at(-1)).toFile(`${out}/${kind}-${variant}-${width}-${theme}-settled.png`);
        const metas = await Promise.all(tiles.map(b => sharp(b).metadata()));
        const w = metas[0].width, h = Math.max(...metas.map(m => m.height)), cols = 3, rows = Math.ceil(tiles.length / cols);
        await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: theme === 'dark' ? '#222' : '#fff' } })
          .composite(tiles.map((input, i) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
          .png().toFile(`${out}/${kind}-${variant}-${width}-${theme}.png`);
      }
    }
    await context.close();
  }
}
await browser.close();
console.log(issues.length ? [...new Set(issues)].join('\n') : 'no label overlaps, overflow, crossings or small phone text found');
