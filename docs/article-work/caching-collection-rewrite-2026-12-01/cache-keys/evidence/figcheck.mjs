// Rendered figure check for the second repair of Cache keys. For each scene and
// variant, it injects frames into the built preview page at 1280 and 375 px, in light
// and dark, and reports:
//   - text overlapping text, chips overlapping chips, text sitting on a chip it is not
//     part of, and anything leaving the drawing;
//   - the smallest rendered size of a value on a chip, per figure and width;
//   - measured contrast, from the computed fill or stroke and every ancestor's opacity,
//     against the page surface: 4.5:1 for text (3:1 for large text, 18.66 px bold or
//     24 px), and 3:1 for coloured strokes and fills that carry meaning (chip outlines,
//     discs, bars, coloured paths). Neutral rule lines (--line) are decoration.
// It writes a contact sheet per variant (frames in reading order, last one settled).
// Usage: node figcheck.mjs <base url> <output dir> [kind ...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH ?? '/opt/node22/lib/node_modules/playwright');
import sharp from 'sharp';
import { scenes } from '../../../../../src/components/application-caching/keys/scenes.mjs';

const [base = 'http://127.0.0.1:4531', out = '.', ...args] = process.argv.slice(2);
const sheets = !args.includes('--no-sheets');
const only = args.filter(a => !a.startsWith('--'));
const widthsArg = args.find(a => a.startsWith('--widths='));
const themesArg = args.find(a => a.startsWith('--themes='));
const WIDTHS = widthsArg ? widthsArg.slice(9).split(',').map(Number) : [1280, 375];
const THEMES = themesArg ? themesArg.slice(9).split(',') : ['light', 'dark'];
mkdirSync(out, { recursive: true });
const FRAMES = Array.from({ length: 24 }, (_, i) => (i + 1) / 24);
const SHEET = [2, 5, 8, 11, 14, 17, 20, 23].map(i => FRAMES[i]);
const issues = new Set();
const motion = new Map(); // problem -> frame indices where it was seen
const minValue = {};
const lowest = {}; // lowest measured contrast in settled frames, by theme
const browser = await chromium.launch();

for (const width of WIDTHS) {
  for (const theme of THEMES) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1, colorScheme: theme });
    const page = await context.newPage();
    await page.goto(`${base}/review/application-caching/cache-keys/`, { waitUntil: 'networkidle' });
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    for (const fig of await page.$$('[data-key-figure]')) {
      const kind = await fig.getAttribute('data-kind');
      if (only.length && !only.includes(kind)) continue;
      const scene = scenes[kind];
      for (const { value: variant } of scene.actions ?? [{ value: scene.defaultVariant }]) {
        const tiles = [];
        for (const t of FRAMES) {
          const found = await fig.evaluate((root, { html, small, settled }) => {
            const stage = root.querySelector('.delight-stage');
            stage.innerHTML = html;
            const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
            const box = svg.getBoundingClientRect();
            const scale = box.width / svg.viewBox.baseVal.width;
            const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
            const probe = document.createElement('div'); probe.style.background = 'var(--color-surface)'; root.appendChild(probe);
            const surface = rgb(getComputedStyle(probe).backgroundColor); probe.remove();
            const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
            const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
            const alpha = el => { let a = 1; for (let e = el; e && e !== svg; e = e.parentElement) a *= Number(e.getAttribute('opacity') ?? 1); return a; };
            const blend = (c, a) => c.slice(0, 3).map((v, i) => v * a + surface[i] * (1 - a));
            const problems = [];
            const sizes = [];
            const lows = { text: 99, graphic: 99 };
            const texts = [...svg.querySelectorAll('text')].filter(e => e.textContent.trim()).map(e => ({ e, s: e.textContent, r: e.getBoundingClientRect(), chip: e.previousElementSibling?.tagName === 'rect' ? e.previousElementSibling : null }));
            const rects = [...svg.querySelectorAll('rect')].filter(r => r.getAttribute('stroke')).map(e => ({ e, r: e.getBoundingClientRect(), label: e.nextElementSibling?.textContent ?? '' }));
            const hit = (a, b, m = 1) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
            for (let i = 0; i < texts.length; i++) {
              const a = texts[i];
              if (a.r.left < box.left - 2 || a.r.right > box.right + 2) problems.push(`outside drawing: "${a.s}"`);
              for (let j = i + 1; j < texts.length; j++) if (hit(a.r, texts[j].r)) problems.push(`text overlap: "${a.s}" / "${texts[j].s}"`);
              for (const c of rects) if (c.e !== a.chip && hit(a.r, c.r, 2)) problems.push(`text on chip: "${a.s}" / chip "${c.label}"`);
            }
            for (let i = 0; i < rects.length; i++) {
              if (rects[i].r.left < box.left - 2 || rects[i].r.right > box.right + 2) problems.push(`chip outside drawing: "${rects[i].label}"`);
              for (let j = i + 1; j < rects.length; j++) if (hit(rects[i].r, rects[j].r)) problems.push(`chip overlap: "${rects[i].label}" / "${rects[j].label}"`);
            }
            if (settled) {
              for (const { e, s, chip } of texts) {
                const st = getComputedStyle(e);
                const px = parseFloat(st.fontSize) * scale, bold = Number(st.fontWeight) >= 600;
                if (chip) sizes.push(px);
                const c = ratio(blend(rgb(st.fill), alpha(e)), surface);
                const need = px >= 24 || (bold && px >= 18.66) ? 3 : 4.5;
                if (need === 4.5) lows.text = Math.min(lows.text, c);
                if (c < need) problems.push(`contrast ${c.toFixed(2)} < ${need}: text "${s}" (${px.toFixed(1)} px)`);
                if (px < 11.5) problems.push(`small text ${px.toFixed(1)} px: "${s}"`);
              }
              for (const el of svg.querySelectorAll('rect, circle, path')) {
                const st = getComputedStyle(el);
                const raw = el.getAttribute('stroke') ?? el.getAttribute('fill') ?? '';
                if (!/var\(--(c\d|cache|miss|db)\)/.test(raw)) continue;
                if (el.tagName === 'circle' && el.getAttribute('fill') === 'none' && el.hasAttribute('opacity')) continue; // arrival pulse
                const paint = el.getAttribute('stroke') && el.getAttribute('stroke') !== 'none' ? st.stroke : st.fill;
                const c = ratio(blend(rgb(paint), alpha(el)), surface);
                lows.graphic = Math.min(lows.graphic, c);
                if (c < 3) problems.push(`contrast ${c.toFixed(2)} < 3: ${el.tagName} ${raw}`);
              }
            }
            return { problems, lows, minSize: sizes.length ? Math.min(...sizes) : null };
          }, { html: scene.render(t, variant), small: width < 600, settled: t === 1 });
          for (const p of found.problems) {
            if (t === 1) issues.add(`SETTLED ${kind}/${variant} ${width}px: ${p}`);
            else { const k = `${kind}/${variant} ${width}px ${theme}: ${p}`; (motion.get(k) ?? motion.set(k, []).get(k)).push(FRAMES.indexOf(t)); }
          }
          if (t === 1) for (const k of ['text', 'graphic']) { const key = `${theme} ${k}`; lowest[key] = Math.min(lowest[key] ?? 99, found.lows[k]); }
          if (found.minSize) { const k = `${kind} ${width}px`; minValue[k] = Math.min(minValue[k] ?? 99, found.minSize); }
          if (sheets && SHEET.includes(t)) tiles.push(await (await fig.$('.delight-stage')).screenshot());
        }
        if (!sheets) continue;
        const metas = await Promise.all(tiles.map(b => sharp(b).metadata()));
        const w = metas[0].width, h = Math.max(...metas.map(m => m.height)), cols = width < 600 ? 4 : 3, rows = Math.ceil(tiles.length / cols);
        await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: theme === 'dark' ? '#222' : '#fff' } })
          .composite(tiles.map((input, i) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
          .png().toFile(`${out}/${kind}-${variant}-${width}-${theme}.png`);
      }
    }
    await context.close();
  }
}
await browser.close();
// Settled-frame problems are defects. During motion a travelling chip may pass over
// things; only an overlap that lasts two or more frames in a row (a chip parked on a
// label for about a second) is reported.
console.log(issues.size ? [...issues].join('\n') : 'settled frames: no overlaps, overflow, small text or contrast failures found');
const parked = [];
for (const [k, idx] of motion) { let run = 1, best = 1; for (let i = 1; i < idx.length; i++) { run = idx[i] === idx[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); } if (best >= 2) parked.push(`${k} (${best} frames)`); }
console.log(parked.length ? `in motion, lasting 2+ frames:\n${[...new Set(parked.map(p => p.replace(/ (light|dark):/, ':')))].join('\n')}` : 'in motion: no overlap lasting two frames or more');
console.log('lowest measured contrast, settled frames (body-size text needs 4.5, graphics 3):');
for (const [k, v] of Object.entries(lowest)) console.log(`  ${k}: ${v.toFixed(2)}`);
console.log('smallest value on a chip (rendered px):');
for (const [k, v] of Object.entries(minValue)) console.log(`  ${k}: ${v.toFixed(1)}`);
