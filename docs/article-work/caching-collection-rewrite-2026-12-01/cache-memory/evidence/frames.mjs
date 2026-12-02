// Rendered figure check for Cache memory and eviction (adapted from Freshness and invalidation's).
// Injects frames of every scene and variant into the live preview page at 1280 px and
// 375 px, in light and dark, screenshots them into contact sheets, and reports any label
// (a text, or a chip's box) that overlaps another label or leaves the drawing.
// Usage: node frames.mjs <base url> <output dir> [kind ...]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sharp = require('sharp');
import { scenes } from '../../../../../src/components/application-caching/memory/scenes.mjs';

const [base = 'http://127.0.0.1:4534', out = '.', ...only] = process.argv.slice(2);
const FRAMES = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.9, 1];
const issues = [];
const browser = await chromium.launch();
for (const width of [1280, 375]) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(`${base}/review/application-caching/cache-memory/`, { waitUntil: 'networkidle' });
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; }' });
    for (const fig of await page.$$('[data-memory-figure]')) {
      const kind = await fig.getAttribute('data-kind');
      if (only.length && !only.includes(kind)) continue;
      const scene = scenes[kind];
      const variants = scene.range ? ['3000', '500', '10000'] : (scene.actions ?? [{ value: scene.defaultVariant }]).map(a => a.value);
      for (const variant of variants) {
        const tiles = [];
        for (const t of FRAMES) {
          const html = scene.render(t, variant);
          const found = await fig.evaluate((root, { html, small }) => {
            const stage = root.querySelector('.delight-stage');
            stage.innerHTML = html;
            const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
            const box = svg.getBoundingClientRect();
            // A chip is a <g> holding a rounded rect and its text; judge it by its rect.
            const labels = [];
            for (const e of svg.querySelectorAll('text')) {
              if (!e.textContent.trim()) continue;
              const g = e.parentElement;
              const rect = g.tagName === 'g' && g.querySelector(':scope > rect[rx="7"]');
              labels.push({ s: e.textContent, r: (rect || e).getBoundingClientRect(), chip: !!rect });
            }
            const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            // Marks a label must not sit on: filled cells, squares, bars and discs (not chip
            // boxes, outlines or shaded bands). Added in the second repair round.
            const marks = [...svg.querySelectorAll('rect, circle')].filter(m => {
              if (m.closest('g') && m.getAttribute('rx') === '7') return false;
              const fill = m.getAttribute('fill');
              if (!fill || fill === 'none' || Number(m.getAttribute('opacity') ?? 1) < 0.5) return false;
              const r = m.getBoundingClientRect();
              return r.width > 2 && r.height > 2;
            }).map(m => m.getBoundingClientRect());
            const problems = [];
            for (let i = 0; i < labels.length; i++) {
              const a = labels[i];
              if (a.r.left < box.left - 2 || a.r.right > box.right + 2 || a.r.top < box.top - 2 || a.r.bottom > box.bottom + 2) problems.push(`outside drawing: "${a.s}"`);
              for (let j = i + 1; j < labels.length; j++) if (hit(a.r, labels[j].r)) problems.push(`overlap: "${a.s}" / "${labels[j].s}"`);
              if (marks.some(m => hit(a.r, m))) problems.push(`label on a mark: "${a.s}"`);
            }
            return problems;
          }, { html, small: width < 600 });
          for (const p of found) issues.push(`${kind}/${variant} ${width}px ${theme} t=${t}: ${p}`);
          if (out !== '-') tiles.push(await (await fig.$('.delight-stage')).screenshot());
        }
        if (out === '-') continue;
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
// The stepped trace: every step of every policy, final-state sheets per policy.
const { draw: drawTrace, states } = await import('../../../../../src/components/application-caching/memory/trace.mjs');
for (const width of [1280, 375]) for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${base}/review/application-caching/cache-memory/`, { waitUntil: 'networkidle' });
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  const fig = await page.$('[data-memory-trace]');
  for (const policy of Object.keys(states)) {
    const tiles = [];
    for (let step = 0; step < states[policy].length; step++) {
      const html = drawTrace(policy, step, false) + drawTrace(policy, step, true);
      const found = await fig.evaluate((root, { html, small }) => {
        const stage = root.querySelector('.delight-stage'); stage.innerHTML = html;
        const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape'), box = svg.getBoundingClientRect();
        const labels = [...svg.querySelectorAll('text')].filter(e => e.textContent.trim()).map(e => { const g = e.parentElement, rect = g.tagName === 'g' && g.querySelector(':scope > rect[rx="7"]'); return { s: e.textContent, r: (rect || e).getBoundingClientRect() }; });
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const out = [];
        labels.forEach((a, i) => { if (a.r.left < box.left - 2 || a.r.right > box.right + 2 || a.r.top < box.top - 2 || a.r.bottom > box.bottom + 2) out.push(`outside drawing: "${a.s}"`); for (const b of labels.slice(i + 1)) if (hit(a.r, b.r)) out.push(`overlap: "${a.s}" / "${b.s}"`); });
        return out;
      }, { html, small: width < 600 });
      for (const p of found) issues.push(`trace/${policy} ${width}px ${theme} step ${step}: ${p}`);
      if (out !== '-' && (step % 5 === 0 || step === states[policy].length - 1)) tiles.push(await (await fig.$('.delight-stage')).screenshot());
    }
    if (out === '-') continue;
    const metas = await Promise.all(tiles.map(b => sharp(b).metadata()));
    const w = metas[0].width, h = Math.max(...metas.map(m => m.height)), cols = 2, rows = Math.ceil(tiles.length / cols);
    await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: theme === 'dark' ? '#222' : '#fff' } })
      .composite(tiles.map((input, i) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h }))).png().toFile(`${out}/trace-${policy}-${width}-${theme}.png`);
  }
  await context.close();
}
await browser.close();
console.log(issues.length ? issues.join('\n') : 'no label overlaps or overflow found');
