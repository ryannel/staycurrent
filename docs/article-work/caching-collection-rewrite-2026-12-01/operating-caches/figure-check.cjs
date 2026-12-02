// Rendered-page checks for the figures of "Operating a cache" (adapted from the
// Versioned cache fills check, without its stepped figure).
// Usage: node figure-check.cjs http://127.0.0.1:4508/review/application-caching/operating-caches/ <outdir>
// For each width (375, 1280) and theme (light, dark): watches every animated figure from
// its first frame to its settled frame, screenshots both, checks label overlaps in the
// drawing shown at that width and labels that spill outside it, and uses every variant
// tab, Pause and Replay by keyboard. Also checks reduced motion and horizontal overflow.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const url = process.argv[2];
const out = process.argv[3];
fs.mkdirSync(out, { recursive: true });
const report = { url, date: new Date().toISOString(), runs: [], problems: [] };
const problem = (where, what) => { report.problems.push(`${where}: ${what}`); };

// Boxes of every label unit in the visible drawing: a chip (a <g> holding a rect and a
// text) counts as one unit; a bare <text> is its own unit.
async function overlaps(fig) {
  return fig.evaluate(root => {
    const svg = [...root.querySelectorAll('.delight-stage svg')].find(s => s.getBoundingClientRect().width > 0);
    if (!svg) return ['no visible svg'];
    const units = [];
    for (const t of svg.querySelectorAll('text')) {
      if (!t.textContent.trim()) continue;
      const g = t.parentElement.tagName === 'g' && t.parentElement.querySelector('rect') ? t.parentElement : null;
      const el = g ?? t;
      if (units.some(u => u.el === el)) continue;
      const r = el.getBoundingClientRect();
      units.push({ el, text: (g ? 'chip ' : '') + t.textContent.trim(), r });
    }
    const hits = [];
    const box = svg.getBoundingClientRect();
    for (const u of units) if (u.r.left < box.left - 2 || u.r.right > box.right + 2 || u.r.top < box.top - 2 || u.r.bottom > box.bottom + 2) hits.push(`"${u.text}" spills outside the drawing`);
    for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
      const a = units[i].r, b = units[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 1.5 && h > 1.5) hits.push(`"${units[i].text}" × "${units[j].text}" (${w.toFixed(0)}×${h.toFixed(0)} px)`);
    }
    return hits;
  });
}

// Measured contrast in the visible drawing, from computed colours (opacity blended onto
// the page background): every label against the background (WCAG text, at least 4.5:1),
// every coloured mark that is not a hairline guide against the background (at least 3:1),
// and every mark colour against the miss colour, so nothing that is not a miss could be
// read as one. Returns the worst cases.
async function contrast(fig) {
  return fig.evaluate(root => {
    const svg = [...root.querySelectorAll('.delight-stage svg')].find(s => s.getBoundingClientRect().width > 0);
    if (!svg) return null;
    const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
    let bgEl = root; let bg = null;
    while (bgEl && !bg) { const c = parse(getComputedStyle(bgEl).backgroundColor); if (c && c.a > 0) bg = c; bgEl = bgEl.parentElement; }
    bg = bg ?? { r: 255, g: 255, b: 255, a: 1 };
    const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    // Perceptual distance (CIE76 ΔE in L*a*b*): luminance contrast cannot tell coral from
    // the miss colour's red-orange, or teal from it either, so hue needs its own measure.
    const toLab = c => { const f = x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = [f(c.r), f(c.g), f(c.b)];
      const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
      const t = v => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))]; };
    const deltaE = (a, b) => { const [p, q] = [toLab(a), toLab(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
    const blend = (c, alpha, under) => ({ r: c.r * alpha + under.r * (1 - alpha), g: c.g * alpha + under.g * (1 - alpha), b: c.b * alpha + under.b * (1 - alpha) });
    const opacityOf = el => { let o = 1; for (let e = el; e && e !== svg; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
    const probe = document.createElement('span'); probe.style.color = 'var(--miss)'; root.appendChild(probe);
    const miss = parse(getComputedStyle(probe).color); probe.remove();
    const lineProbe = document.createElement('span'); lineProbe.style.color = 'var(--line)'; root.appendChild(lineProbe);
    const line = parse(getComputedStyle(lineProbe).color); lineProbe.remove();
    const same = (a, b) => a && b && Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 6;
    const texts = [], marks = [], nearMiss = [];
    for (const t of svg.querySelectorAll('text')) {
      if (!t.textContent.trim() || t.getBoundingClientRect().width === 0) continue;
      const c = parse(getComputedStyle(t).fill); if (!c) continue;
      // A chip's label sits on the chip's own fill.
      const rect = t.parentElement.tagName === 'g' ? t.parentElement.querySelector('rect') : null;
      const under = rect ? blend(parse(getComputedStyle(rect).fill) ?? bg, 1, bg) : bg;
      texts.push({ text: t.textContent.trim().slice(0, 40), ratio: ratio(blend(c, opacityOf(t), under), under) });
    }
    for (const el of svg.querySelectorAll('rect, circle, path')) {
      const st = getComputedStyle(el);
      const op = opacityOf(el);
      if (op < 0.5) continue;                 // fading pulses and tinted backdrops
      for (const prop of ['fill', 'stroke']) {
        const c = parse(st[prop]); if (!c || c.a === 0) continue;
        if (same(c, bg) || same(c, line)) continue;     // the paper, and hairline guides
        if (prop === 'stroke' && parseFloat(st.strokeWidth) < 1.5) continue;
        const shown = blend(c, op, bg);
        marks.push({ el: el.tagName, colour: `rgb(${c.r},${c.g},${c.b})`, ratio: ratio(shown, bg) });
        if (!same(c, miss)) nearMiss.push({ colour: `rgb(${c.r},${c.g},${c.b})`, ratio: deltaE(c, miss) });
      }
    }
    const worst = (xs, n = 3) => xs.sort((a, b) => a.ratio - b.ratio).slice(0, n).map(x => ({ ...x, ratio: Math.round(x.ratio * 100) / 100 }));
    const uniq = xs => [...new Map(xs.map(x => [x.colour, x])).values()];
    return { texts: worst(texts), marks: worst(uniq(marks)), nearMiss: worst(uniq(nearMiss)) };
  });
}
const checkContrast = (label, c, entry) => {
  if (!c) return;
  entry.contrast = entry.contrast ?? [];
  entry.contrast.push(c);
  if (c.texts[0] && c.texts[0].ratio < 4.5) problem(label, `label contrast ${c.texts[0].ratio}:1 ("${c.texts[0].text}")`);
  if (c.marks[0] && c.marks[0].ratio < 3) problem(label, `mark contrast ${c.marks[0].ratio}:1 (${c.marks[0].colour} ${c.marks[0].el})`);
  if (c.nearMiss[0] && c.nearMiss[0].ratio < 15) problem(label, `${c.nearMiss[0].colour} is close to the miss colour (ΔE ${c.nearMiss[0].ratio})`);
};

const settle = async (fig, page, extra = 400) => {
  // Wait until the player reports progress 1 (or the stepped figure, which has none).
  for (let i = 0; i < 150; i++) {
    const p = await fig.getAttribute('data-progress');
    if (p === null || Number(p) >= 1) break;
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(extra);
};

(async () => {
  const browser = await chromium.launch();
  // The four width-and-theme runs go in parallel, each in its own context.
  const configs = [];
  for (const width of [375, 1280]) for (const scheme of ['light', 'dark']) configs.push([width, scheme]);
  await Promise.all(configs.map(async ([width, scheme]) => {
    const tag = `${width}-${scheme}`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url, { waitUntil: 'networkidle' });
    const run = { tag, figures: [] };
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) problem(tag, `page scrolls sideways by ${overflow}px`);
    const figs = page.locator('figure[data-ops-figure]');
    const n = await figs.count();
    for (let i = 0; i < n; i++) {
      const fig = figs.nth(i);
      const kind = await fig.getAttribute('data-kind');
      if (process.env.ONLY && !process.env.ONLY.split(',').includes(kind)) continue;
      const label = `${tag} figure ${kind}`;
      const entry = { kind, variants: [] };
      await fig.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await fig.screenshot({ path: path.join(out, `${tag}-${kind}-first.png`) });
      entry.firstProgress = Number(await fig.getAttribute('data-progress'));
      if (entry.firstProgress > 0.2) problem(label, `did not start near its first frame (progress ${entry.firstProgress})`);
      // Sample overlaps while it plays, then at the settled frame.
      const transient = new Set();
      for (let k = 0; k < 24; k++) {
        const p = Number(await fig.getAttribute('data-progress'));
        if (p >= 1) break;
        (await overlaps(fig)).forEach(h => transient.add(h));
        await page.waitForTimeout(450);
      }
      await settle(fig, page);
      await fig.screenshot({ path: path.join(out, `${tag}-${kind}-settled.png`) });
      const settled = await overlaps(fig);
      settled.forEach(h => problem(`${label} settled`, `overlap ${h}`));
      checkContrast(`${label} settled`, await contrast(fig), entry);
      entry.transientOverlaps = [...transient].filter(h => !settled.includes(h));
      const pauseHidden = await fig.locator('[data-pause]').isHidden();
      if (!pauseHidden) problem(label, 'Pause still shown after the animation settled');
      // Replay restarts from the beginning; Pause then Resume.
      await fig.locator('[data-replay]').click();
      await page.waitForTimeout(300);
      const afterReplay = Number(await fig.getAttribute('data-progress'));
      if (afterReplay > 0.2) problem(label, `Replay did not restart (progress ${afterReplay})`);
      const pause = fig.locator('[data-pause]');
      await pause.focus();
      await page.keyboard.press('Enter');
      const paused = await pause.textContent();
      const p1 = Number(await fig.getAttribute('data-progress'));
      await page.waitForTimeout(600);
      const p2 = Number(await fig.getAttribute('data-progress'));
      if (paused.trim() !== 'Resume' || p2 !== p1) problem(label, `Pause by keyboard did not hold (label ${paused}, ${p1} → ${p2})`);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      if (Number(await fig.getAttribute('data-progress')) <= p2) problem(label, 'Resume did not continue');
      await settle(fig, page);
      // Every variant tab, by keyboard.
      const tabs = fig.locator('[data-variant-action]');
      for (let v = 0; v < await tabs.count(); v++) {
        const tab = tabs.nth(v);
        const value = await tab.getAttribute('data-variant-action');
        await tab.focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(200);
        const pressed = await tab.getAttribute('aria-pressed');
        const alt = await fig.locator('.delight-stage').getAttribute('aria-label');
        if (pressed !== 'true') problem(`${label} ${value}`, 'tab not marked pressed');
        await page.waitForTimeout(1500);
        await fig.screenshot({ path: path.join(out, `${tag}-${kind}-${value}-mid.png`) });
        await settle(fig, page);
        await fig.screenshot({ path: path.join(out, `${tag}-${kind}-${value}-settled.png`) });
        const o = await overlaps(fig);
        o.forEach(h => problem(`${label} ${value} settled`, `overlap ${h}`));
        checkContrast(`${label} ${value} settled`, await contrast(fig), entry);
        entry.variants.push({ value, alt, overlaps: o.length });
      }
      run.figures.push(entry);
    }
    run.errors = errors;
    errors.forEach(e => problem(tag, `console: ${e}`));
    report.runs.push(run);
    await context.close();
  }));
  // Reduced motion: every figure shows its final frame at once, with no Pause.
  const rm = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await rm.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  const figs = page.locator('figure[data-ops-figure]');
  const reduced = [];
  for (let i = 0; i < await figs.count(); i++) {
    const fig = figs.nth(i);
    await fig.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const progress = Number(await fig.getAttribute('data-progress'));
    const pauseHidden = await fig.locator('[data-pause]').isHidden();
    reduced.push({ kind: await fig.getAttribute('data-kind'), progress, pauseHidden });
    if (progress !== 1 || !pauseHidden) problem(`reduced motion ${await fig.getAttribute('data-kind')}`, `progress ${progress}, Pause hidden ${pauseHidden}`);
  }
  report.reducedMotion = reduced;
  await rm.close();
  await browser.close();
  fs.writeFileSync(path.join(out, 'figure-check.json'), JSON.stringify(report, null, 1));
  console.log(`${report.problems.length} problems`);
  report.problems.forEach(p => console.log(' -', p));
  for (const r of report.runs) for (const f of r.figures) if (f.contrast) {
    const t = Math.min(...f.contrast.map(c => c.texts[0]?.ratio ?? 99)), m = Math.min(...f.contrast.map(c => c.marks[0]?.ratio ?? 99)), n = Math.min(...f.contrast.map(c => c.nearMiss[0]?.ratio ?? 99));
    console.log(`contrast ${r.tag} ${f.kind}: labels ≥ ${t.toFixed(2)}, marks ≥ ${m.toFixed(2)}, non-miss colours ΔE from miss ≥ ${n.toFixed(1)}`);
  }
  for (const r of report.runs) for (const f of r.figures) if (f.transientOverlaps.length) console.log(`transient ${r.tag} ${f.kind}: ${f.transientOverlaps.length}`, f.transientOverlaps.slice(0, 4).join(' | '));
})();
