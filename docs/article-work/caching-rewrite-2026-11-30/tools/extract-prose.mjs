// Extract an article's prose from the built page, with every figure, caption,
// control and text alternative omitted. Usage:
//   node extract-prose.mjs <dist dir> <slug> > prose.txt
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const [dist, slug] = process.argv.slice(2);
const base = 'learn/databases/application-caching';
const file = path.join(dist, base, slug === 'index' ? '' : slug, 'index.html');
const article = parse(fs.readFileSync(file, 'utf8')).querySelector('article');
article.querySelectorAll('figure, script, style, details, nav.article-contents, [aria-hidden="true"]').forEach(n => n.remove());
article.querySelectorAll('sup').forEach(n => n.replaceWith('^' + n.text));
article.querySelectorAll('sub').forEach(n => n.replaceWith('_' + n.text));

const out = [];
const text = n => n.text.replace(/\s+/g, ' ').trim();
function walk(node) {
  for (const n of node.childNodes) {
    if (!n.tagName) continue;
    const tag = n.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag)) out.push('\n' + '#'.repeat(+tag[1]) + ' ' + text(n) + '\n');
    else if (tag === 'p' || tag === 'blockquote') out.push(text(n) + '\n');
    else if (tag === 'pre') out.push('```\n' + n.text.replace(/\n+$/, '') + '\n```\n');
    else if (tag === 'ul' || tag === 'ol') { n.querySelectorAll(':scope > li').forEach((li, i) => out.push((tag === 'ol' ? `${i + 1}. ` : '- ') + text(li))); out.push(''); }
    else if (tag === 'table') { n.querySelectorAll('tr').forEach(tr => out.push('| ' + tr.querySelectorAll('th,td').map(text).join(' | ') + ' |')); out.push(''); }
    else if (tag === 'dl') { n.querySelectorAll('dt,dd').forEach(d => out.push((d.tagName === 'DT' ? '' : '  ') + text(d))); out.push(''); }
    else walk(n);
  }
}
walk(article);
process.stdout.write(out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n');
