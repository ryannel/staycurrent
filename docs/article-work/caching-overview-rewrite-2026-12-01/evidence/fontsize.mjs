// Phone legibility check (finding 19): at 375 px, renders every frame listed of every
// figure and variant into the live page and reports the smallest rendered text size in
// CSS pixels (the SVG font size times the drawing's scale), listing any text below the
// threshold.
// Usage: node fontsize.mjs <base url> [threshold px]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { scenes } from '../../../../src/components/application-caching/bounce/scenes.mjs';

const [base = 'http://localhost:4321', threshold = '12.5'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 375, height: 900 }, reducedMotion: 'reduce' })).newPage();
await page.goto(`${base}/review/application-caching/`, { waitUntil: 'networkidle' });
const lines = [];
for (const fig of await page.$$('[data-bounce-figure]')) {
  const kind = await fig.getAttribute('data-kind');
  const scene = scenes[kind];
  let min = Infinity;
  const small = new Set();
  for (const variant of (scene.actions ?? [{ value: scene.defaultVariant }]).map(a => a.value)) {
    for (const t of [0.3, 0.6, 1]) {
      const found = await fig.evaluate((root, html) => {
        const stage = root.querySelector('.delight-stage');
        stage.innerHTML = html;
        const svg = stage.querySelector('.bounce-portrait');
        const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        return [...svg.querySelectorAll('text')].filter(e => e.textContent.trim()).map(e => ({ s: e.textContent, px: parseFloat(getComputedStyle(e).fontSize) * scale }));
      }, scene.render(t, variant));
      for (const f of found) { min = Math.min(min, f.px); if (f.px < Number(threshold)) small.add(`"${f.s}" ${f.px.toFixed(1)}px`); }
    }
  }
  lines.push(`${small.size ? 'LOW ' : 'ok  '} ${kind}: smallest text ${min.toFixed(1)} px${small.size ? ' — ' + [...small].join(', ') : ''}`);
}
await browser.close();
console.log(lines.join('\n'));
