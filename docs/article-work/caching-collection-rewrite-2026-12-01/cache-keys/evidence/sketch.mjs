// Quick drafting harness: renders a cache keys scene outside the site, at chosen
// frames, desktop and phone, light and dark, into contact sheets. The rendered-page
// checks (frames.mjs, controls.mjs) are the ones that count.
// Usage: node sketch.mjs <out dir> <kind> [frames comma-separated]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { scenes } from '../../../../../src/components/application-caching/keys/scenes.mjs';
const [out, kind, frameArg = '0.3,0.6,1'] = process.argv.slice(2);
const frames = frameArg.split(',').map(Number);
const scene = scenes[kind];
const variants = (scene.actions ?? [{ value: scene.defaultVariant }]).map(a => a.value);
const themes = {
  light: '--color-surface:#f9f7f2;--color-surface-alt:#f0ede5;--color-text:#24211a;--color-text-secondary:#5d584d;--color-rule-strong:#c9c3b3;--c0:#c4603f;--c1:#4f7ea3;--c2:#b07d22;--c3:#8b6e98;--cache:#277a73;--miss:#b4523a;--db:#9a6b1f;',
  dark: '--color-surface:#1c1a17;--color-surface-alt:#262320;--color-text:#dcd7cc;--color-text-secondary:#a8a294;--color-rule-strong:#4a453d;--c0:#e08a6c;--c1:#93b4cd;--c2:#d6ac67;--c3:#b39cc2;--cache:#8ac7bb;--miss:#ee9a7e;--db:#d6ac67;',
};
const browser = await chromium.launch();
for (const [theme, vars] of Object.entries(themes)) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  let body = '';
  for (const v of variants) {
    body += `<h3>${v}</h3><div class=row>`;
    for (const f of frames) body += `<div class=cell><div class=wide>${scene.render(f, v)}</div><div class=narrow>${scene.render(f, v)}</div></div>`;
    body += '</div>';
  }
  await page.setContent(`<style>:root{${vars}--font-sans:system-ui,sans-serif;--ink:var(--color-text);--muted:var(--color-text-secondary);--line:var(--color-rule-strong)}
  body{background:var(--color-surface);color:var(--color-text);font-family:var(--font-sans);margin:8px}
  .row{display:flex;gap:16px;align-items:flex-start}.cell{display:flex;gap:8px}
  .wide{width:520px}.narrow{width:300px} svg{width:100%;height:auto;display:block;overflow:visible}
  .wide .bounce-portrait,.narrow .bounce-landscape{display:none}</style>${body}`);
  await page.screenshot({ path: `${out}/${kind}-${theme}.png`, fullPage: true });
  await page.close();
}
await browser.close();
