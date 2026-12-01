// Adapted for Caching with Redis (port 4507, [data-redis-figure]) from Freshness and invalidation's copy of the overview rewrite's evidence/controls.mjs.
// Control check for the caching overview's figures on the live preview page.
// For each figure: it plays from the first frame when scrolled into view and settles at
// the final frame; Pause stops it and Resume continues; Replay restarts it; every
// variant tab is reached with the keyboard and switches the drawing and its label.
// Reduced motion shows the final frame with Pause and Replay hidden. Also checks that
// the page has no horizontal scroll at 375 px. When a figure finishes while Pause has
// keyboard focus, focus moves to Replay.
// Usage: node controls.mjs <base url>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // installed globally

const base = process.argv[2] ?? 'http://localhost:4321';
const url = `${base}/review/application-caching/redis/`;
const results = [];
const fail = (m) => results.push(`FAIL ${m}`);
const pass = (m) => results.push(`ok   ${m}`);
const progress = (fig) => fig.evaluate(r => Number(r.dataset.progress ?? -1));
const wait = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch();

for (const width of [1280, 375]) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; }' });
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  scroll > 0 ? fail(`${width}px: page scrolls sideways by ${scroll}px`) : pass(`${width}px: no horizontal scroll`);
  const figures = await page.$$('[data-redis-figure]');
  for (const fig of figures) {
    const kind = await fig.getAttribute('data-kind');
    const name = `${width}px ${kind}`;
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
    const a = await progress(fig); await wait(500); const b = await progress(fig);
    label === 'Resume' && a === b ? pass(`${name}: Pause holds the frame`) : fail(`${name}: Pause (${label}, ${a} → ${b})`);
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

// Reduced motion: the final frame, no playback controls.
const reduced = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const page = await reduced.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
for (const fig of await page.$$('[data-redis-figure]')) {
  const kind = await fig.getAttribute('data-kind');
  const s = await fig.evaluate(r => ({ p: r.dataset.progress, pause: r.querySelector('[data-pause]').hidden, replay: r.querySelector('[data-replay]').hidden }));
  s.p === '1' && s.pause && s.replay ? pass(`reduced motion ${kind}: final frame, playback hidden`) : fail(`reduced motion ${kind}: ${JSON.stringify(s)}`);
}
await browser.close();
console.log(results.join('\n'));
console.log(`${results.filter(r => r.startsWith('FAIL')).length} failures, ${results.length} checks`);
