// Mid-animation frames and keyboard operation of the variant tabs.
const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  await page.goto('http://localhost:4408/learn/databases/application-caching/operating-caches/', { waitUntil: 'networkidle' });
  const figs = await page.$$('article figure.cache-story');
  const log = [];
  for (let i = 0; i < figs.length; i++) {
    await figs[i].scrollIntoViewIfNeeded();
    await page.waitForTimeout(2500);
    await figs[i].screenshot({ path: `${out}/mid-${i}.png` });
    const progress = await figs[i].getAttribute('data-progress');
    log.push(`figure ${i}: progress after 2.5 s ${Number(progress).toFixed(2)}`);
  }
  // Keyboard: focus the second variant tab of the failover figure and press Enter.
  const fail = await page.$('figure[data-kind="failover"]');
  const tab = await fail.$('[data-variant-action="default"]');
  await tab.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  log.push(`keyboard: failover variant now ${await fail.getAttribute('data-variant')}, aria-pressed ${await tab.getAttribute('aria-pressed')}`);
  const replay = await fail.$('[data-replay]');
  await replay.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(16000);
  log.push(`replay: progress ${await fail.getAttribute('data-progress')}, pause hidden ${await (await fail.$('[data-pause]')).isHidden()}`);
  console.log(log.join('\n'));
  await browser.close();
})();
