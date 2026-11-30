// Write a figures-only copy of each built article for the first visual reading:
// the title, then each figure with its visible caption and controls, in article order.
// Prose, contents, long aria labels and "Figure as text" alternatives are removed.
// Usage: node figures-only.mjs <dist dir> <slug>...
// Output: <dist>/review-figures/<slug>/index.html (dist is rebuilt by every build).
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const [dist, ...slugs] = process.argv.slice(2);
const base = 'learn/databases/application-caching';
const report = {};
for (const slug of slugs) {
  const file = path.join(dist, base, slug === 'index' ? '' : slug, 'index.html');
  const root = parse(fs.readFileSync(file, 'utf8'));
  const article = root.querySelector('article');
  const title = article.querySelector('h1')?.text.trim() ?? slug;
  const figures = article.querySelectorAll('figure').filter(f => !f.parentNode.closest?.('figure'));
  figures.forEach((figure, i) => {
    figure.querySelectorAll('[aria-label]').forEach(n => {
      if (n.getAttribute('role') === 'img') n.setAttribute('aria-label', `Figure ${i + 1}`);
    });
    figure.querySelectorAll('details').forEach(n => n.remove());
  });
  const scripts = article.querySelectorAll('script').map(s => s.outerHTML).join('\n');
  article.set_content(`<header class="essay-header"><h1>${title}</h1><p>Figures-only preview</p></header>\n` +
    figures.map(f => f.outerHTML).join('\n') + '\n' + scripts);
  const main = root.querySelector('main');
  // Keep only the article inside main; drop site navigation, search and footers.
  main.set_content(article.outerHTML);
  root.querySelectorAll('body > header nav, body > footer').forEach(n => n.remove());
  root.querySelectorAll('[data-pagefind-body]').forEach(n => n.removeAttribute('data-pagefind-body'));
  // Figures rewrite their aria-label when a variant is chosen; keep the short label.
  main.insertAdjacentHTML('beforeend', `<script>
    const keep = () => document.querySelectorAll('article figure').forEach((f, i) =>
      f.querySelectorAll('[role="img"]').forEach(n => { if (n.getAttribute('aria-label') !== 'Figure ' + (i + 1)) n.setAttribute('aria-label', 'Figure ' + (i + 1)); }));
    new MutationObserver(keep).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-label'] });
    keep();
  </script>`);
  root.querySelector('head').insertAdjacentHTML('beforeend', '<meta name="robots" content="noindex, nofollow">');
  const outDir = path.join(dist, 'review-figures', slug);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), root.toString());
  const visible = parse(root.querySelector('main')?.outerHTML ?? '');
  visible.querySelectorAll('script,style,svg').forEach(n => n.remove());
  report[slug] = { figures: figures.length, nonSvgText: visible.text.replace(/\s+/g, ' ').trim().slice(0, 4000) };
}
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
