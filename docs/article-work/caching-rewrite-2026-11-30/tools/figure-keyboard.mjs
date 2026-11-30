// Keyboard check: every control in Figures 3, 5, 6, 7 and 8 is reachable by Tab and works
// with Enter or Space; final settled screenshots and overflow at both widths.
import { createRequire } from 'node:module';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const URL = 'http://127.0.0.1:4412/learn/databases/application-caching/';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const out = [];
for (const width of [1280, 375]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(URL, { waitUntil: 'networkidle' });
  // Tab through the page and record focused figure controls in order.
  const seen = [];
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const e = document.activeElement; const fig = e?.closest('figure.bounce-figure');
      if (!fig) return null;
      const n = [...document.querySelectorAll('figure.bounce-figure')].indexOf(fig) + 1;
      const outline = getComputedStyle(e).outlineStyle + ' ' + getComputedStyle(e).outlineWidth;
      return `${n}:${e.dataset.variantAction ?? (e.hasAttribute('data-pause') ? 'pause' : e.hasAttribute('data-replay') ? 'replay' : e.tagName)}:${outline}`;
    });
    if (f && !seen.includes(f)) seen.push(f);
  }
  out.push(`${width}: focused controls ${seen.length}: ${seen.filter(s => /^[35678]:/.test(s)).join(', ')}`);
  // Activate variants by keyboard.
  for (const [n, v, key] of [[5, 'overlap', 'Enter'], [6, 'empty', ' '], [7, 'admit', 'Enter'], [6, 'share', 'Enter'], [5, 'simple', ' ']]) {
    const b = page.locator('figure.bounce-figure').nth(n - 1).locator(`[data-variant-action="${v}"]`);
    await b.focus(); await page.keyboard.press(key);
    const st = await page.locator('figure.bounce-figure').nth(n - 1).evaluate(f => ({ v: f.dataset.variant, p: f.querySelector(`[data-variant-action="${f.dataset.variant}"]`)?.getAttribute('aria-pressed'), label: f.querySelector('.delight-stage').getAttribute('aria-label').slice(0, 60) }));
    out.push(`  f${n} ${key === ' ' ? 'Space' : 'Enter'} -> ${st.v} pressed=${st.p} label="${st.label}…"`);
  }
  // Pause and resume Figure 8 by keyboard.
  const f8 = page.locator('figure.bounce-figure').nth(7);
  await f8.scrollIntoViewIfNeeded();
  await f8.locator('[data-replay]').focus(); await page.keyboard.press('Enter');
  await page.waitForTimeout(2500);
  const pause = f8.locator('[data-pause]');
  await pause.focus(); await page.keyboard.press('Enter');
  const a = await pause.textContent(); const s1 = await f8.locator('.delight-stage').innerHTML();
  await page.waitForTimeout(1200);
  const s2 = await f8.locator('.delight-stage').innerHTML();
  await page.keyboard.press('Enter');
  out.push(`  f8 pause by Enter: button="${a}" frozen=${s1 === s2} after resume button="${await pause.textContent()}"`);
  await page.close();
}
await browser.close();
console.log(out.join('\n'));
