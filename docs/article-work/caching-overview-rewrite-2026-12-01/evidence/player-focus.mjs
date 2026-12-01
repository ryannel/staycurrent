// Shared-player check (finding 18) on other articles that use delight/player.mjs.
// For the first few players on each page: scroll into view, focus Pause, pause and resume
// with Enter, wait for the figure to finish, and check that Pause hid and focus moved to
// Replay. Also reports page errors.
// Usage: node player-focus.mjs <base url> <path> [<path> ...]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, ...paths] = process.argv.slice(2);
const browser = await chromium.launch();
const out = [];
for (const path of paths) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + path, { waitUntil: 'networkidle' });
  const pauses = await page.$$('[data-pause]');
  let checked = 0;
  for (const pause of pauses.slice(0, 2)) {
    await pause.evaluate(p => p.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    if (await pause.evaluate(p => p.hidden)) { out.push(`skip ${path}: a Pause was already hidden`); continue; }
    await pause.focus();
    await page.keyboard.press('Enter'); await page.waitForTimeout(200); await page.keyboard.press('Enter');
    const hid = await page.waitForFunction(p => p.hidden, pause, { timeout: 45000 }).then(() => true).catch(() => false);
    const focus = await page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}${a.hasAttribute('data-replay') ? '[data-replay]' : ''}` : 'none'; });
    const ok = hid && focus === 'BUTTON[data-replay]';
    out.push(`${ok ? 'ok  ' : 'FAIL'} ${path} player ${checked + 1}: pause hidden ${hid}, focus on ${focus}`);
    checked++;
  }
  out.push(errors.length ? `FAIL ${path}: page errors ${errors.join(' | ')}` : `ok   ${path}: no page errors (${pauses.length} players)`);
}
await browser.close();
console.log(out.join('\n'));
console.log(`${out.filter(l => l.startsWith('FAIL')).length} failures`);
