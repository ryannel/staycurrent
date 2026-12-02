// Rendered-page checks for the figures of "Versioned cache fills".
// Usage: node figure-check.cjs http://127.0.0.1:4504/learn/databases/application-caching/versioned-fills/ <outdir>
// For each width (375, 1280) and theme (light, dark): watches every animated figure from
// its first frame to its settled frame, screenshots both, checks label overlaps in the
// drawing shown at that width, uses every variant tab, Pause and Replay, and drives the
// stepped figure by keyboard. Also checks reduced motion and horizontal overflow.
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
    for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
      const a = units[i].r, b = units[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 1.5 && h > 1.5) hits.push(`"${units[i].text}" × "${units[j].text}" (${w.toFixed(0)}×${h.toFixed(0)} px)`);
    }
    return hits;
  });
}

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
    const figs = page.locator('figure[data-versioned-figure]');
    const n = await figs.count();
    for (let i = 0; i < n; i++) {
      const fig = figs.nth(i);
      const kind = await fig.getAttribute('data-kind');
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
        entry.variants.push({ value, alt, overlaps: o.length });
      }
      run.figures.push(entry);
    }
    // The stepped figure, by keyboard.
    const steps = page.locator('[data-vf-steps]');
    await steps.scrollIntoViewIfNeeded();
    const counter = steps.locator('[data-step]');
    const next = steps.locator('[data-next]');
    await next.focus();
    for (let k = 0; k < 4; k++) await page.keyboard.press('Enter');
    const atEnd = await counter.textContent();
    const nextDisabled = await next.getAttribute('aria-disabled');
    const focusKept = await page.evaluate(() => document.activeElement?.hasAttribute('data-next'));
    await steps.screenshot({ path: path.join(out, `${tag}-steps-token-5.png`) });
    const so = await overlaps(steps);
    so.forEach(h => problem(`${tag} steps token 5`, `overlap ${h}`));
    if (atEnd.trim() !== '5 / 5' || nextDisabled !== 'true' || !focusKept) problem(`${tag} steps`, `keyboard Next: counter ${atEnd}, aria-disabled ${nextDisabled}, focus kept ${focusKept}`);
    await steps.locator('[data-back]').focus();
    await page.keyboard.press('Enter');
    if ((await counter.textContent()).trim() !== '4 / 5') problem(`${tag} steps`, 'Back did not step back');
    await steps.locator('[data-reset]').focus();
    await page.keyboard.press('Enter');
    if ((await counter.textContent()).trim() !== '1 / 5') problem(`${tag} steps`, 'Reset did not return to step 1');
    await steps.locator('[data-run="plain"]').focus();
    await page.keyboard.press('Enter');
    for (let k = 0; k < 4; k++) await next.click();
    await steps.screenshot({ path: path.join(out, `${tag}-steps-plain-5.png`) });
    (await overlaps(steps)).forEach(h => problem(`${tag} steps plain 5`, `overlap ${h}`));
    const plainSay = await steps.locator('[data-explanation]').textContent();
    if (!plainSay.includes('the cache says £20')) problem(`${tag} steps`, 'plain run did not reach its failing step');
    await steps.locator('[data-reset]').click();
    await steps.locator('[data-play]').click();
    await page.waitForTimeout(4500);
    const played = (await counter.textContent()).trim();
    if (played === '1 / 5') problem(`${tag} steps`, 'Play did not advance');
    await steps.locator('[data-play]').click();
    run.steps = { atEnd: atEnd.trim(), nextDisabled, focusKept, played };
    run.errors = errors;
    errors.forEach(e => problem(tag, `console: ${e}`));
    report.runs.push(run);
    await context.close();
  }));
  // Reduced motion: every figure shows its final frame at once, with no Pause.
  const rm = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await rm.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  const figs = page.locator('figure[data-versioned-figure]');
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
  for (const r of report.runs) for (const f of r.figures) if (f.transientOverlaps.length) console.log(`transient ${r.tag} ${f.kind}: ${f.transientOverlaps.length}`, f.transientOverlaps.slice(0, 4).join(' | '));
})();
