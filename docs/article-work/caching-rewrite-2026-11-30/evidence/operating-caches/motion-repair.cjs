// Repair checks: mid-animation frames of the changed figures, keyboard operation of every
// variant tab and of Pause/Replay, and reduced motion. Usage: node motion-repair.cjs <out> <url>
const { chromium } = require('playwright');
const [out, url] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const log = [];
  for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, colorScheme: scheme });
    await page.goto(url, { waitUntil: 'networkidle' });
    for (const [kind, times] of [['validity', [3000, 9500]], ['failover', [3500, 5000, 6500, 15500]], ['ramp', [4000, 10500]], ['lookup', [7500]], ['deployments', [8500]]]) {
      const fig = await page.$(`figure[data-kind="${kind}"]`);
      await fig.scrollIntoViewIfNeeded();
      const replay = await fig.$('[data-replay]');
      await replay.focus(); await page.keyboard.press('Enter');
      let last = 0;
      for (const ms of times) { await page.waitForTimeout(ms - last); last = ms; await fig.screenshot({ path: `${out}/m-${kind}-${scheme}-${ms}.png` }); }
      log.push(`${scheme} ${kind}: Replay by Enter; progress at ${last} ms ${Number(await fig.getAttribute('data-progress')).toFixed(2)}`);
    }
    // Every variant tab by keyboard: focus it, Space selects it.
    for (const fig of await page.$$('figure.cache-story')) {
      for (const tab of await fig.$$('[data-variant-action]')) {
        await tab.focus(); await page.keyboard.press('Space'); await page.waitForTimeout(200);
        log.push(`${scheme} ${await fig.getAttribute('data-kind')}: ${await tab.getAttribute('data-variant-action')} -> variant ${await fig.getAttribute('data-variant')}, aria-pressed ${await tab.getAttribute('aria-pressed')}, focus outline ${await tab.evaluate(e => getComputedStyle(e).outlineStyle)}`);
      }
    }
    // Pause by keyboard freezes the frame.
    const f7 = await page.$('figure[data-kind="failover"]');
    await (await f7.$('[data-replay]')).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    await (await f7.$('[data-pause]')).focus(); await page.keyboard.press('Space');
    const a = await f7.getAttribute('data-progress'); await page.waitForTimeout(1500);
    log.push(`${scheme} failover: paused by Space, progress ${Number(a).toFixed(3)} then ${Number(await f7.getAttribute('data-progress')).toFixed(3)}`);
    await page.close();
  }
  const rm = await browser.newPage({ viewport: { width: 375, height: 900 }, reducedMotion: 'reduce' });
  await rm.goto(url, { waitUntil: 'networkidle' });
  for (const kind of ['validity', 'failover', 'ramp']) {
    const fig = await rm.$(`figure[data-kind="${kind}"]`); await fig.scrollIntoViewIfNeeded(); await rm.waitForTimeout(300);
    log.push(`reduced motion 375 ${kind}: progress ${await fig.getAttribute('data-progress')}`);
  }
  console.log(log.join('\n'));
  await browser.close();
})();
