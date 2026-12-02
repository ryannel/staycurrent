// Measured contrast and miss-colour check for the fill-token trio's figures (second repair).
// For each article, figure, variant, width and theme, renders frames from early in the run
// to the settled one (t = 0.15 … 1) into the live page's figure, then measures every SVG
// text and mark from its computed colour, with opacity composited over the page background:
//   - text below 4.5:1 is a failure;
//   - any colour that is not the miss colour but is within ΔE2000 10 of it is a failure
//     (nothing else may be taken for a miss);
//   - marks below 3:1 are listed, for review by eye.
// Usage: NODE_PATH=/opt/node-tools/node_modules node contrast.mjs http://127.0.0.1:4541 [slug ...]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../../../../src/components/application-caching/', import.meta.url);
const ARTICLES = [
  { slug: 'versioned-fills', sel: '[data-versioned-figure]', scenes: (await import(new URL('versioned/scenes.mjs', ROOT))).scenes },
  { slug: 'cache-misses', sel: '[data-misses-figure]', scenes: (await import(new URL('misses/scenes.mjs', ROOT))).scenes },
  { slug: 'redis', sel: '[data-redis-figure]', scenes: (await import(new URL('redis/scenes.mjs', ROOT))).scenes },
];
const base = process.argv[2] ?? 'http://127.0.0.1:4541';
const only = process.argv.slice(3);
const FRAMES = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];

// Runs in the page: measure one rendered SVG.
function measure(root, { html, small }) {
  const stage = root.querySelector('.delight-stage');
  stage.innerHTML = html;
  const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (x, y) => { const p = lum(x), q = lum(y); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
  const lab = ({ r, g, b }) => {
    const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const R = f(r), G = f(g), B = f(b);
    const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
    const h = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
    return [116 * h(Y) - 16, 500 * (h(X) - h(Y)), 200 * (h(Y) - h(Z))];
  };
  const de2000 = (c1, c2) => {
    const [L1, a1, b1] = lab(c1), [L2, a2, b2] = lab(c2), rad = Math.PI / 180;
    const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
    const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
    const a1p = a1 * (1 + G), a2p = a2 * (1 + G), C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
    const hp = (x, y) => { const v = Math.atan2(y, x) / rad; return v < 0 ? v + 360 : v; };
    const h1 = hp(a1p, b1), h2 = hp(a2p, b2), dL = L2 - L1, dC = C2p - C1p;
    let dh = h2 - h1; if (C1p * C2p === 0) dh = 0; else if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
    const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin(dh / 2 * rad), Lm = (L1 + L2) / 2, Cpm = (C1p + C2p) / 2;
    let hm = h1 + h2;
    if (C1p * C2p !== 0) hm = Math.abs(h1 - h2) > 180 ? (h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2) : (h1 + h2) / 2;
    const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
    const SL = 1 + 0.015 * (Lm - 50) ** 2 / Math.sqrt(20 + (Lm - 50) ** 2), SC = 1 + 0.045 * Cpm, SH = 1 + 0.015 * Cpm * T;
    const RT = -2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad);
    return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
  };
  let bg = null;
  for (let e = root; e && !bg; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.99) bg = c; }
  bg ??= parse(getComputedStyle(document.documentElement).backgroundColor);
  const blend = (c, o) => ({ r: c.r * o + bg.r * (1 - o), g: c.g * o + bg.g * (1 - o), b: c.b * o + bg.b * (1 - o) });
  const op = el => { let o = 1; for (let e = el; e && e.tagName !== 'svg'; e = e.parentElement) o *= +(getComputedStyle(e).opacity); return o; };
  const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
  const probe = svg.querySelector('text');
  const old = probe.style.fill; probe.style.fill = 'var(--miss)';
  const miss = parse(getComputedStyle(probe).fill); probe.style.fill = old;
  const sameAsMiss = c => Math.abs(c.r - miss.r) + Math.abs(c.g - miss.g) + Math.abs(c.b - miss.b) < 2;
  const texts = [], marks = [], near = [];
  for (const t of svg.querySelectorAll('text')) {
    if (!t.textContent.trim()) continue;
    const c = parse(getComputedStyle(t).fill), o = op(t) * c.a;
    if (o < 0.3) continue;
    texts.push({ s: t.textContent, ratio: ratio(blend(c, o), bg) });
    if (!sameAsMiss(c) && de2000(c, miss) < 10) near.push(`text "${t.textContent}" ${getComputedStyle(t).fill}`);
  }
  for (const el of svg.querySelectorAll('path,circle,rect')) {
    const cs = getComputedStyle(el);
    for (const prop of ['stroke', 'fill']) {
      const v = cs[prop];
      if (!v || v === 'none' || v.startsWith('url')) continue;
      const c = parse(v), o = op(el) * c.a * (prop === 'fill' ? +cs.fillOpacity : +cs.strokeOpacity);
      if (o < 0.05) continue;
      if (!sameAsMiss(c) && de2000(c, miss) < 10) near.push(`${prop} ${v}`);
      marks.push({ k: `${prop} ${v} @${o.toFixed(2)}`, ratio: +ratio(blend(c, o), bg).toFixed(2) });
    }
  }
  return { texts, marks, near };
}

const browser = await chromium.launch();
let textFails = 0, missLike = 0;
const low = new Set();
for (const a of ARTICLES) {
  if (only.length && !only.includes(a.slug)) continue;
  for (const theme of ['light', 'dark']) {
    for (const width of [1280, 375]) {
      const page = await (await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' })).newPage();
      await page.goto(`${base}/review/application-caching/${a.slug}/`, { waitUntil: 'networkidle' });
      await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
      for (const fig of await page.$$(a.sel)) {
        const kind = await fig.getAttribute('data-kind');
        const scene = a.scenes[kind];
        const variants = scene.actions?.map(x => x.value) ?? [scene.defaultVariant ?? 'story'];
        for (const variant of variants) {
          for (const t of FRAMES) {
            const r = await fig.evaluate(measure, { html: scene.render(t, variant), small: width < 600 });
            const where = `${a.slug} ${theme} ${width} ${kind}/${variant} t=${t}`;
            for (const x of r.texts) if (x.ratio < 4.5) { textFails++; console.log(`TEXT FAIL ${where}: "${x.s}" ${x.ratio.toFixed(2)}`); }
            for (const n of r.near) { missLike++; console.log(`MISS-LIKE ${where}: ${n}`); }
            for (const m of r.marks) if (m.ratio < 3) low.add(`${a.slug} ${theme} ${kind}: ${m.k} ${m.ratio}`);
          }
        }
      }
      // Versioned cache fills' stepped test table: every step of both runs.
      if (a.slug === 'versioned-fills') {
        const steps = await import(new URL('versioned/steps.mjs', ROOT));
        const fig = await page.$('[data-vf-steps]');
        for (const run of ['token', 'plain']) {
          for (let step = 0; step < steps.runs[run].length; step++) {
            const r = await fig.evaluate(measure, { html: steps.render(run, step), small: width < 600 });
            const where = `${a.slug} ${theme} ${width} steps/${run} step ${step + 1}`;
            for (const x of r.texts) if (x.ratio < 4.5) { textFails++; console.log(`TEXT FAIL ${where}: "${x.s}" ${x.ratio.toFixed(2)}`); }
            for (const n of r.near) { missLike++; console.log(`MISS-LIKE ${where}: ${n}`); }
            for (const m of r.marks) if (m.ratio < 3) low.add(`${a.slug} ${theme} steps: ${m.k} ${m.ratio}`);
          }
        }
      }
      await page.close();
    }
  }
}
console.log(`\nMarks under 3:1 (context marks; review by eye):\n${[...low].sort().join('\n')}`);
console.log(`\n${textFails} text contrast failures; ${missLike} non-miss colours within ΔE2000 10 of the miss colour`);
await browser.close();
process.exit(textFails || missLike ? 1 : 0);
