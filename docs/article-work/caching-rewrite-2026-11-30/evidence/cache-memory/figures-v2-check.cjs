// Figures 2, 4 and 8: every variant chosen by keyboard, played through with frames sampled,
// settled; text overlaps, text outside the drawing, page overflow; Pause/Replay by keyboard;
// Figure 8 counters against EX cells during volatile-lru.
const { chromium } = require('playwright');
const [base, out] = process.argv.slice(2);
const probe = el => {
  const svg = [...el.querySelectorAll('svg')].find(s => s.getBoundingClientRect().width > 0);
  const S = svg.getBoundingClientRect();
  const boxes = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  const hits = [], outside = [];
  for (let a = 0; a < boxes.length; a++) {
    const A = boxes[a].r;
    if (A.left < S.left - 1 || A.right > S.right + 1 || A.top < S.top - 1 || A.bottom > S.bottom + 1) outside.push(boxes[a].t);
    for (let b = a + 1; b < boxes.length; b++) { const B = boxes[b].r; if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 2 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 3) hits.push(boxes[a].t + ' / ' + boxes[b].t); }
  }
  const all = svg.textContent;
  const ev = (all.match(/evicted_keys: ([\d,]+)/) || [])[1], oom = (all.match(/errorstat_OOM: ([\d,]+)/) || [])[1];
  const ex = [...svg.querySelectorAll('text')].filter(t => t.textContent === 'EX').length;
  return { hits, outside, ev, oom, ex };
};
(async () => {
  const b = await chromium.launch(); const rep = []; const seq = [];
  for (const [w, tag] of [[1280, 'desktop'], [375, 'phone']]) for (const scheme of ['light', 'dark']) {
    const page = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme });
    await page.goto(base + '/learn/databases/application-caching/cache-memory/');
    const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    if (pageOverflow) rep.push({ tag, scheme, pageOverflow });
    for (const kind of ['scale', 'headroom', 'policy']) {
      const fig = await page.$(`figure[data-kind="${kind}"]`);
      await fig.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
      const values = await fig.$$eval('[data-variant-action]', bs => bs.map(x => x.dataset.variantAction));
      for (const v of values) {
        await fig.$eval(`[data-variant-action="${v}"]`, el => el.focus());
        await page.keyboard.press('Enter');
        const pressed = await fig.$eval(`[data-variant-action="${v}"]`, el => el.getAttribute('aria-pressed'));
        if (pressed !== 'true') rep.push({ kind, v, tag, scheme, error: 'aria-pressed not set by Enter' });
        const t0 = Date.now(); const frames = [];
        while (Date.now() - t0 < 10500) { const f = await fig.evaluate(probe); frames.push({ ms: Date.now() - t0, ...f }); await page.waitForTimeout(200); }
        const bad = frames.filter(f => f.hits.length || f.outside.length);
        if (bad.length) rep.push({ kind, v, tag, scheme, bad: bad.slice(0, 3) });
        if (kind === 'policy') {
          const ser = frames.map(f => `${f.ex}:${f.ev}/${f.oom}`);
          seq.push({ v, tag, scheme, ser: ser.join(' ') });
          // volatile-lru: OOM must be 0 while any EX cell remains, and evictions must stop once OOM starts.
          if (v === 'volatile-lru') {
            const n = s => Number(String(s).replace(/,/g, ''));
            const viol = frames.filter((f, i) => (f.ex > 0 && n(f.oom) > 0) || (n(f.oom) > 0 && n(f.ev) < 20000));
            rep.push({ kind, v, tag, scheme, sequenceViolations: viol.length });
          }
        }
        await fig.screenshot({ path: `${out}/${kind}-${v}-${tag}-${scheme}.png` });
      }
      // Pause and Replay by keyboard.
      await fig.$eval('[data-replay]', el => el.focus()); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
      await fig.$eval('[data-pause]', el => el.focus()); await page.keyboard.press('Enter');
      const label = await fig.$eval('[data-pause]', el => el.textContent.trim());
      const a = await fig.evaluate(el => el.querySelector('.delight-stage').innerHTML.length + ':' + el.querySelector('.delight-stage').innerHTML.slice(-400));
      await page.waitForTimeout(700);
      const c = await fig.evaluate(el => el.querySelector('.delight-stage').innerHTML.length + ':' + el.querySelector('.delight-stage').innerHTML.slice(-400));
      await page.keyboard.press('Enter'); const label2 = await fig.$eval('[data-pause]', el => el.textContent.trim());
      rep.push({ kind, tag, scheme, pausedLabel: label, heldWhilePaused: a === c, afterResume: label2 });
      await page.waitForTimeout(9500);
    }
    await page.close();
  }
  console.log(JSON.stringify({ rep, seq: seq.filter(s => s.scheme === 'light') }, null, 1)); await b.close();
})();
