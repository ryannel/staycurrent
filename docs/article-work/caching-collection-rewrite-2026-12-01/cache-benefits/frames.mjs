// Rendered figure check for "Deciding what and where to cache".
// Injects frames of every scene and variant into the live preview page at desktop and
// 375 px, in light and dark, saves contact sheets, and reports text that overlaps other
// text, sits on a token, or leaves the drawing, and any sideways page scroll.
// Usage: node frames.mjs <base url> <output dir> [kind ...]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
import sharp from 'sharp';
import { scenes } from '../../../../src/components/application-caching/benefits/scenes.mjs';

const [base = 'http://127.0.0.1:4501', out = '.', ...only] = process.argv.slice(2);
const FRAMES = [0.05, 0.15, 0.3, 0.45, 0.6, 0.72, 0.84, 0.92, 1];
// Labels are checked on 60 evenly spaced frames, so moving chips are caught between the sampled pictures.
const CHECKED = [...new Set([...Array.from({ length: 60 }, (_, i) => +(i / 59).toFixed(3)), ...FRAMES])].sort((a, b) => a - b);
const issues = [];
const browser = await chromium.launch();
for (const width of [1280, 375]) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1, colorScheme: theme });
    const page = await context.newPage();
    await page.goto(`${base}/review/application-caching/cache-benefits/`, { waitUntil: 'networkidle' });
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; }' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) issues.push(`${width}px ${theme}: page scrolls sideways by ${overflow}px`);
    const figures = await page.$$('[data-benefits-figure]');
    for (const fig of figures) {
      const kind = await fig.getAttribute('data-kind');
      if (only.length && !only.includes(kind)) continue;
      const scene = scenes[kind];
      const variants = (scene.actions ?? [{ value: scene.defaultVariant }]).map(a => a.value);
      for (const variant of variants) {
        const tiles = [];
        for (const t of CHECKED) {
          const html = scene.render(t, variant);
          const found = await fig.evaluate((root, { html, small }) => {
            const stage = root.querySelector('.delight-stage');
            stage.innerHTML = html;
            const svg = stage.querySelector(small ? '.bounce-portrait' : '.bounce-landscape');
            const box = svg.getBoundingClientRect();
            const texts = [...svg.querySelectorAll('text')].filter(e => e.textContent.trim())
              .map(e => ({ s: e.textContent, r: e.getBoundingClientRect(), o: +(e.getAttribute('opacity') ?? e.parentElement.getAttribute('opacity') ?? 1) }))
              .filter(x => x.o > 0.3);
            const discs = [...svg.querySelectorAll('circle')]
              .filter(c => (c.getAttribute('fill') ?? '').startsWith('var(--') && c.getAttribute('fill') !== 'var(--color-surface)')
              .map(c => c.getBoundingClientRect());
            const hit = (a, b, m = 1) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
            const problems = [];
            for (let i = 0; i < texts.length; i++) {
              const a = texts[i];
              if (a.r.left < box.left - 2 || a.r.right > box.right + 2 || a.r.top < box.top - 2 || a.r.bottom > box.bottom + 2) problems.push(`outside drawing: "${a.s}"`);
              for (let j = i + 1; j < texts.length; j++) if (hit(a.r, texts[j].r, 2)) problems.push(`overlap: "${a.s}" / "${texts[j].s}"`);
              for (const d of discs) if (hit(a.r, d, 3)) { problems.push(`on a token: "${a.s}"`); break; }
            }
            return problems;
          }, { html, small: width < 600 });
          for (const p of found) issues.push(`${kind}/${variant} ${width}px ${theme} t=${t}: ${p}`);
          if (FRAMES.includes(t)) tiles.push(await (await fig.$('.delight-stage')).screenshot());
        }
        const metas = await Promise.all(tiles.map(b => sharp(b).metadata()));
        const w = Math.max(...metas.map(m => m.width)), h = Math.max(...metas.map(m => m.height)), cols = 3, rows = Math.ceil(tiles.length / cols);
        await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: theme === 'dark' ? '#222' : '#fff' } })
          .composite(tiles.map((input, i) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
          .png().toFile(`${out}/${kind}-${variant}-${width}-${theme}.png`);
      }
    }
    await context.close();
  }
}
await browser.close();
const distinct = [...new Set(issues.map(i => i.replace(/ t=[\d.]+/, '')))];
console.log(issues.length ? `${issues.length} findings (${distinct.length} distinct):\n${distinct.join('\n')}` : 'no text overlaps, labels on tokens or overflow found');
