// Rendered figure check for the Cache keys rewrite (adapted from the overview's).
// Injects frames of every scene and variant into the live preview page at desktop and
// 375 px, in light and dark, screenshots them into contact sheets, and reports text that
// overlaps other text or leaves the drawing.
// Usage: node frames.mjs <base url> <output dir> [kind ...]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH ?? 'playwright'); // installed globally
import sharp from 'sharp';
import { scenes } from '../../../../../src/components/application-caching/keys/scenes.mjs';

const [base = 'http://localhost:4321', out = '.', ...only] = process.argv.slice(2);
const FRAMES = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.9, 1];
const issues = [];
const browser = await chromium.launch();
for (const width of [1280, 375]) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(`${base}/review/application-caching/cache-keys/`, { waitUntil: 'networkidle' });
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; }' });
    const figures = await page.$$('[data-key-figure]');
    for (const fig of figures) {
      const kind = await fig.getAttribute('data-kind');
      if (only.length && !only.includes(kind)) continue;
      const scene = scenes[kind];
      const variants = (scene.actions ?? [{ value: scene.defaultVariant }]).map(a => a.value);
      for (const variant of variants) {
        const tiles = [];
        for (const t of FRAMES) {
          const html = scene.render(t, variant);
          const found = await fig.evaluate((root, { html, small }) => {
            const stage = root.querySelector('.delight-stage');
            stage.innerHTML = html;
            const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
            const box = svg.getBoundingClientRect();
            const texts = [...svg.querySelectorAll('text')].filter(e => e.textContent.trim()).map(e => ({ s: e.textContent, r: e.getBoundingClientRect() }));
            const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            const problems = [];
            for (let i = 0; i < texts.length; i++) {
              const a = texts[i];
              if (a.r.left < box.left - 2 || a.r.right > box.right + 2) problems.push(`outside drawing: "${a.s}"`);
              for (let j = i + 1; j < texts.length; j++) if (hit(a.r, texts[j].r)) problems.push(`overlap: "${a.s}" / "${texts[j].s}"`);
            }
            return problems;
          }, { html, small: width < 600 });
          for (const p of found) issues.push(`${kind}/${variant} ${width}px ${theme} t=${t}: ${p}`);
          tiles.push(await (await fig.$('.delight-stage')).screenshot());
        }
        // A contact sheet: frames in reading order, three to a row.
        const metas = await Promise.all(tiles.map(b => sharp(b).metadata()));
        const w = metas[0].width, h = Math.max(...metas.map(m => m.height)), cols = 3, rows = Math.ceil(tiles.length / cols);
        await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: theme === 'dark' ? '#222' : '#fff' } })
          .composite(tiles.map((input, i) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
          .png().toFile(`${out}/${kind}-${variant}-${width}-${theme}.png`);
      }
    }
    await context.close();
  }
}
await browser.close();
console.log(issues.length ? issues.join('\n') : 'no text overlaps or overflow found');
