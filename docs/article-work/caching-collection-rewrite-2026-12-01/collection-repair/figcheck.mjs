// Rendered figure checks for the collection repair of application caching (2 December 2026).
// For every figure this repair changed: (1) frames: 60 frames of every variant, injected into
// the live page at 1280 and 375 px in light and dark, checked for labels that overlap or
// leave the drawing, with contact sheets of nine frames; (2) measured contrast of every text
// and mark, opacity composited (text under 4.5:1 fails; any non-miss colour within ΔE2000 10
// of the miss colour fails; marks under 3:1 are listed for review by eye); (3) controls:
// plays from the first frame in view, Pause/Resume/Replay by keyboard, settles, every tab by
// keyboard, text alternative, reduced motion shows the final frame, no sideways scroll.
// The measuring code is the fill-token trio's contrast.mjs and Handling cache misses'
// controls.mjs, unchanged in substance.
// Usage: NODE_PATH=/opt/node-tools/node_modules node figcheck.mjs http://127.0.0.1:4551 [sheet dir]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sharp = require('sharp');
const ROOT = new URL('../../../../src/components/application-caching/', import.meta.url);
const S = async dir => (await import(new URL(`${dir}/scenes.mjs`, ROOT))).scenes;
const ARTICLES = [
  { slug: '', sel: '[data-bounce-figure]', scenes: await S('bounce'), kinds: ['patterns'] },
  { slug: 'cache-benefits', sel: '[data-benefits-figure]', scenes: await S('benefits'), kinds: ['choose', 'replay', 'changes', 'percentiles', 'fanout', 'layers', 'coldstart', 'loadtest'] },
  { slug: 'cache-keys', sel: '[data-key-figure]', scenes: await S('keys'), kinds: ['inputs'] },
  { slug: 'cache-misses', sel: '[data-misses-figure]', scenes: await S('misses'), kinds: ['onetoken'] },
  { slug: 'operating-caches', sel: '[data-ops-figure]', scenes: await S('operations'), kinds: ['outcomes', 'causes', 'deploy', 'regions', 'rollout', 'disabled', 'refill'] },
];
const only = (process.env.ONLY ?? '').split(',').filter(Boolean);
const base = process.argv[2] ?? 'http://127.0.0.1:4551';
const out = process.argv[3] ?? '-';
const urlOf = a => `${base}/review/application-caching/${a.slug ? a.slug + '/' : ''}`;
const CHECKED = Array.from({ length: 60 }, (_, i) => +(i / 59).toFixed(3));
const SHEET = [0.05, 0.15, 0.3, 0.45, 0.6, 0.72, 0.84, 0.92, 1];
const CONTRAST = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];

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

function labels(root, { html, small }) {
  const stage = root.querySelector('.delight-stage');
  stage.innerHTML = html;
  const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
  const box = svg.getBoundingClientRect();
  const found = [];
  for (const e of svg.querySelectorAll('text')) {
    if (!e.textContent.trim()) continue;
    let o = 1;
    for (let el = e; el && el.tagName !== 'svg'; el = el.parentElement) o *= +getComputedStyle(el).opacity;
    if (o < 0.05) continue;
    const g = e.parentElement;
    const rect = g.tagName === 'g' && g.querySelector(':scope > rect[rx="7"]');
    found.push({ s: e.textContent, r: (rect || e).getBoundingClientRect() });
  }
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const problems = [];
  for (let i = 0; i < found.length; i++) {
    const a = found[i];
    if (a.r.left < box.left - 2 || a.r.right > box.right + 2 || a.r.top < box.top - 2 || a.r.bottom > box.bottom + 2) problems.push(`outside drawing: "${a.s}"`);
    for (let j = i + 1; j < found.length; j++) if (hit(a.r, found[j].r)) problems.push(`overlap: "${a.s}" / "${found[j].s}"`);
  }
  return problems;
}

const browser = await chromium.launch();
const issues = [];
let textFails = 0, missLike = 0;
const low = new Set();
for (const a of ARTICLES) {
  if (only.length && !only.includes(a.slug || 'overview')) continue;
  for (const theme of ['light', 'dark']) {
    for (const width of [1280, 375]) {
      const page = await (await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', deviceScaleFactor: 1 })).newPage();
      await page.goto(urlOf(a), { waitUntil: 'networkidle' });
      await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
      for (const fig of await page.$$(a.sel)) {
        const kind = await fig.getAttribute('data-kind');
        if (!a.kinds.includes(kind)) continue;
        const scene = a.scenes[kind];
        const variants = scene.actions?.map(x => x.value) ?? [scene.defaultVariant ?? 'story'];
        for (const variant of variants) {
          const where = `${a.slug || 'overview'} ${theme} ${width} ${kind}/${variant}`;
          for (const t of CHECKED) for (const p of await fig.evaluate(labels, { html: scene.render(t, variant), small: width < 600 })) issues.push(`${where} t=${t}: ${p}`);
          for (const t of CONTRAST) {
            const r = await fig.evaluate(measure, { html: scene.render(t, variant), small: width < 600 });
            for (const x of r.texts) if (x.ratio < 4.5) { textFails++; console.log(`TEXT FAIL ${where} t=${t}: "${x.s}" ${x.ratio.toFixed(2)}`); }
            for (const n of r.near) { missLike++; console.log(`MISS-LIKE ${where} t=${t}: ${n}`); }
            for (const m of r.marks) if (m.ratio < 3) low.add(`${a.slug || 'overview'} ${theme} ${kind}: ${m.k} ${m.ratio}`);
          }
          if (out !== '-') {
            const tiles = [];
            for (const t of SHEET) {
              await fig.evaluate((root, html) => { root.querySelector('.delight-stage').innerHTML = html; }, scene.render(t, variant));
              tiles.push(await (await fig.$('.delight-stage')).screenshot());
            }
            const metas = await Promise.all(tiles.map(b => sharp(b).metadata()));
            const w = metas[0].width, h = Math.max(...metas.map(m => m.height)), cols = 3, rows = Math.ceil(tiles.length / cols);
            await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: theme === 'dark' ? '#222' : '#fff' } })
              .composite(tiles.map((input, i) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
              .png().toFile(`${out}/${a.slug || 'overview'}-${kind}-${variant}-${width}-${theme}.png`);
          }
        }
      }
      await page.close();
    }
  }
}
// Repeated frames report the same clash; keep each once with the first frame it appears in.
const seen = new Map();
for (const i of issues) { const k = i.replace(/ t=[\d.]+:/, ':'); if (!seen.has(k)) seen.set(k, i); }
console.log(seen.size ? [...seen.values()].join('\n') : 'frames: no label overlaps or overflow found');
console.log(`\nMarks under 3:1 (context marks; review by eye):\n${[...low].sort().join('\n')}`);
console.log(`\n${textFails} text contrast failures; ${missLike} non-miss colours within ΔE2000 10 of the miss colour`);

// Controls, on the live page with motion.
const results = [];
const fail = (m) => results.push(`FAIL ${m}`);
const pass = (m) => results.push(`ok   ${m}`);
const progress = (fig) => fig.evaluate(r => Number(r.dataset.progress ?? -1));
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const a of ARTICLES) {
  if (only.length && !only.includes(a.slug || 'overview')) continue;
  const url = urlOf(a);
  for (const width of [1280, 375]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; }' });
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    scroll > 0 ? fail(`${a.slug || 'overview'} ${width}px: page scrolls sideways by ${scroll}px`) : pass(`${a.slug || 'overview'} ${width}px: no horizontal scroll`);
    const figures = await page.$$(a.sel);
    for (const fig of figures) {
      const kind = await fig.getAttribute('data-kind');
      if (!a.kinds.includes(kind)) continue;
      const name = `${a.slug || 'overview'} ${width}px ${kind}`;
      await fig.evaluate(r => r.scrollIntoView({ block: 'start' }));
      await wait(500);
      const p1 = await progress(fig);
      await wait(600);
      const p2 = await progress(fig);
      p2 > p1 && p1 < 0.25 ? pass(`${name}: plays from the start when visible (${p1.toFixed(2)} → ${p2.toFixed(2)})`) : fail(`${name}: not playing (${p1} → ${p2})`);
      // Pause and resume.
      const pause = await fig.$('[data-pause]');
      await pause.focus();
      await page.keyboard.press('Enter');
      const label = await pause.textContent();
      const pa = await progress(fig); await wait(500); const b = await progress(fig);
      label === 'Resume' && pa === b ? pass(`${name}: Pause holds the frame`) : fail(`${name}: Pause (${label}, ${pa} → ${b})`);
      await page.keyboard.press('Enter');
      await wait(400);
      (await progress(fig)) > b ? pass(`${name}: Resume continues`) : fail(`${name}: Resume did not continue`);
      // Let it finish: it should settle at the final frame with Pause hidden.
      await page.waitForFunction(r => r.dataset.progress === '1', fig, { timeout: 30000 }).catch(() => {});
      const settled = await progress(fig), pauseHidden = await pause.evaluate(e => e.hidden);
      settled === 1 && pauseHidden ? pass(`${name}: settles on the final frame`) : fail(`${name}: did not settle (${settled}, pause hidden ${pauseHidden})`);
      // Focus was on Pause when it hid: it should move to Replay, not drop to the page.
      const focusOnReplay = await page.evaluate(r => document.activeElement === r.querySelector('[data-replay]'), fig);
      focusOnReplay ? pass(`${name}: focus moves from the hidden Pause to Replay`) : fail(`${name}: focus lost when Pause hid (${await page.evaluate(() => document.activeElement?.tagName)})`);
      await wait(700);
      (await progress(fig)) === 1 ? pass(`${name}: no loop after settling`) : fail(`${name}: restarted by itself`);
      // Replay from the keyboard.
      const replay = await fig.$('[data-replay]');
      await replay.focus();
      await page.keyboard.press('Enter');
      await wait(150);
      (await progress(fig)) < 0.2 ? pass(`${name}: Replay restarts`) : fail(`${name}: Replay did not restart`);
      // Variants: Tab from Replay backwards is awkward, so focus the first tab and move with Tab.
      const tabs = await fig.$$('[data-variant-action]');
      if (tabs.length) {
        await tabs[0].focus();
        for (let i = 0; i < tabs.length; i++) {
          if (i) await page.keyboard.press('Tab');
          const focused = await page.evaluate(() => document.activeElement?.dataset.variantAction);
          const value = await tabs[i].getAttribute('data-variant-action');
          if (focused !== value) { fail(`${name}: Tab did not reach "${value}" (focus on ${focused})`); continue; }
          const before = await fig.$eval('.delight-stage', e => e.getAttribute('aria-label'));
          await page.keyboard.press('Enter');
          await wait(150);
          const state = await fig.evaluate((r, v) => ({ variant: r.dataset.variant, pressed: r.querySelector(`[data-variant-action="${v}"]`).getAttribute('aria-pressed'), label: r.querySelector('.delight-stage').getAttribute('aria-label'), p: Number(r.dataset.progress) }), value);
          const ok = state.variant === value && state.pressed === 'true' && state.p < 0.2 && (i === 0 || state.label !== before);
          ok ? pass(`${name}: tab "${value}" selects, restarts and relabels`) : fail(`${name}: tab "${value}" ${JSON.stringify(state)}`);
        }
      }
      const alt = await fig.$('details.bounce-text p');
      (alt && (await alt.textContent()).length > 80) ? pass(`${name}: has a text alternative`) : fail(`${name}: missing text alternative`);
    }
    await context.close();
  }

  const reduced = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const rpage = await reduced.newPage();
  await rpage.goto(url, { waitUntil: 'networkidle' });
  for (const fig of await rpage.$$(a.sel)) {
    const kind = await fig.getAttribute('data-kind');
    if (!a.kinds.includes(kind)) continue;
    const s = await fig.evaluate(r => ({ p: r.dataset.progress, pause: r.querySelector('[data-pause]').hidden, replay: r.querySelector('[data-replay]').hidden }));
    s.p === '1' && s.pause && s.replay ? pass(`${a.slug || 'overview'} reduced motion ${kind}: final frame, playback hidden`) : fail(`${a.slug || 'overview'} reduced motion ${kind}: ${JSON.stringify(s)}`);
  }
  await reduced.close();
}
await browser.close();
console.log(results.join('\n'));
console.log(`${results.filter(r => r.startsWith('FAIL')).length} control failures, ${results.length} checks`);
process.exit(textFails || missLike || seen.size || results.some(r => r.startsWith('FAIL')) ? 1 : 0);
