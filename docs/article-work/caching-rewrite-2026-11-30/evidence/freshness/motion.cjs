// Watch each animated figure from first frame to settled frame, and drive controls by keyboard.
const { chromium } = require('playwright');
const out = process.argv[2], url = 'http://127.0.0.1:4404/learn/databases/application-caching/freshness/';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await ctx.newPage();
  await page.goto(url);
  const figs = await page.$$('figure[data-cache-story][data-group="art-freshness"]');
  const report = [];
  for (let i = 0; i < figs.length; i++) {
    const f = figs[i], kind = await f.getAttribute('data-kind');
    await f.scrollIntoViewIfNeeded();
    await page.evaluate(el => el.scrollIntoView({ block: 'start' }), f);
    const samples = [];
    for (let k = 0; k < 40; k++) {
      const p = Number(await f.getAttribute('data-progress'));
      samples.push(p);
      if (k === 6) await f.screenshot({ path: `${out}/mid-${kind}.png` });
      if (p >= 1) break;
      await page.waitForTimeout(500);
    }
    const pause = await f.$('[data-pause]');
    const pauseHidden = await pause.evaluate(b => b.hidden);
    // Keyboard: focus the last variant tab (or Replay) and press Enter.
    const tabs = await f.$$('[data-variant-action]');
    let keyboard = 'no variants';
    if (tabs.length) {
      const last = tabs[tabs.length - 1];
      await last.focus(); await page.keyboard.press('Enter');
      await page.waitForTimeout(200);
      keyboard = `Enter on "${await last.textContent()}" -> aria-pressed=${await last.getAttribute('aria-pressed')}, variant=${await f.getAttribute('data-variant')}, progress restarted=${Number(await f.getAttribute('data-progress')) < 0.5}`;
    }
    const replay = await f.$('[data-replay]');
    await replay.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const afterReplay = Number(await f.getAttribute('data-progress'));
    await pause.focus(); await page.keyboard.press('Space'); await page.waitForTimeout(100);
    const pausedLabel = await pause.textContent();
    const p1 = Number(await f.getAttribute('data-progress')); await page.waitForTimeout(600);
    const p2 = Number(await f.getAttribute('data-progress'));
    report.push({ kind, reachedEnd: samples.at(-1) >= 1, secondsToSettle: (samples.length - 1) * 0.5, pauseHiddenAtEnd: pauseHidden, keyboard, replayRestarted: afterReplay < 0.3, pauseByKeyboard: pausedLabel === 'Resume' && p1 === p2 });
  }
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})();
