// Watch each Cache keys figure play from its first frame, capturing mid-animation frames,
// and operate every variant and the Pause and Replay controls from the keyboard.
// Usage: node motion.cjs <base url> <out dir>
const { chromium } = require('playwright');
const [base, out] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const results = [];
  for (const [w, h] of [[1280, 900], [375, 800]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(base + '/learn/databases/application-caching/cache-keys/', { waitUntil: 'networkidle' });
    const count = await page.locator('figure.cache-story').count();
    for (let i = 0; i < count; i++) {
      const fig = page.locator('figure.cache-story').nth(i);
      await fig.scrollIntoViewIfNeeded();
      await page.evaluate(n => document.querySelectorAll('figure.cache-story')[n].scrollIntoView({ block: 'center' }), i);
      const variants = fig.locator('[data-variant-action]');
      const nv = await variants.count();
      for (let v = 0; v < Math.max(1, nv); v++) {
        if (nv) { await variants.nth(v).focus(); await page.keyboard.press('Enter'); }
        else { await fig.locator('[data-replay]').focus(); await page.keyboard.press('Enter'); }
        const variant = await fig.getAttribute('data-variant');
        for (const ms of [1500, 4000, 7000]) {
          await page.waitForTimeout(ms === 1500 ? 1500 : ms === 4000 ? 2500 : 3000);
          await fig.screenshot({ path: `${out}/motion-fig${i + 1}-${variant}-${w}-${ms}.png` });
        }
        // Keyboard: pause and resume, then replay.
        const pause = fig.locator('[data-pause]');
        let paused = null;
        if (await pause.isVisible()) { await pause.focus(); await page.keyboard.press('Enter'); paused = await pause.textContent(); await page.keyboard.press('Enter'); }
        results.push({ w, figure: i + 1, variant, pressed: nv ? await variants.nth(v).getAttribute('aria-pressed') : 'n/a', pauseLabelAfterEnter: paused });
      }
    }
    await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(results));
})();
