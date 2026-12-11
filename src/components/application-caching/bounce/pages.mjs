// The database's page cache against an application cache, for Glaze's list of products
// under £21 (24 rows, cheapest first). Values are from the rewrite's disposable PostgreSQL
// 16 run (docs/article-work/caching-overview-rewrite-2026-12-01/evidence/lab-output.txt):
// without a suitable index the query read 961 pages, every one already in shared
// buffers, in 20–34 ms; with an index on (shop, currency, price_pence, product_id) it
// read 171 pages in 0.7–0.8 ms. Each drawn cell stands for about 13 pages.
import { cache, chip, curve, database, makeScene, phase, pulse, server, svg, text, travel } from './ink.mjs';

const D = 10;
const COLS = 12, ROWS = 6, CELLS = COLS * ROWS;
const INDEX_CELLS = [0, 12, 24, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45];
const plans = {
  scan: { pages: 961, cells: [...Array(CELLS).keys()], time: '20–34 ms', work: 'join, sort, keep 24' },
  index: { pages: 171, cells: INDEX_CELLS, time: '0.7–0.8 ms', work: 'already in order: keep 24' },
};

function draw(t, variant, small) {
  const now = t * D;
  const W = small ? 440 : 760, H = small ? 600 : 430;
  const S = small ? [70, 150] : [90, 230], C = small ? [220, 60] : [290, 80], DB = small ? [360, 150] : [300, 300];
  const G = small ? { x: 28, y: 300, cell: 26, gap: 6 } : { x: 420, y: 150, cell: 22, gap: 5 };
  const cellAt = i => [G.x + (i % COLS) * (G.cell + G.gap), G.y + Math.floor(i / COLS) * (G.cell + G.gap)];
  const gridW = COLS * (G.cell + G.gap) - G.gap, gridH = ROWS * (G.cell + G.gap) - G.gap;
  const cached = variant === 'cached', plan = plans[variant] ?? plans.scan;
  let s = curve(S, C, -20) + curve(S, DB, small ? -20 : 20);
  s += server(...S, 'Server');
  s += cache(...C, { r: 30, filled: cached, label: '', labelBelow: false });
  s += text(C[0] + (small ? 0 : 44), C[1] + (small ? -42 : 7), 'Cache', { anchor: small ? 'middle' : 'start' });
  if (cached) s += chip(C[0], C[1], 'list', '--cache', { size: 15 });
  s += database(...DB, 'Database', '', !cached && now >= 1.8 && now < 7.2);
  // The database's page cache: pages held in memory.
  s += text(G.x, G.y - 16, 'Database pages in memory', { size: 17, colour: '--muted', anchor: 'start' });
  const legs = { down: [0.6, 1.6], read: [1.8, 5.2], work: [5.3, 6.4], up: [6.6, 7.6] };
  const lit = cached ? 0 : Math.floor(plan.cells.length * phase(now, ...legs.read));
  const on = new Set(plan.cells.slice(0, lit));
  for (let i = 0; i < CELLS; i++) {
    const [x, y] = cellAt(i), hot = on.has(i);
    s += `<rect x="${x}" y="${y}" width="${G.cell}" height="${G.cell}" rx="3" fill="${hot ? 'var(--c0)' : 'var(--color-surface)'}"${hot ? ' fill-opacity=".55"' : ''} stroke="var(${hot ? '--c0' : '--line'})" stroke-width="1.4"/>`;
  }
  // A light link from the database to the pages it holds.
  if (!small) s += curve([DB[0] + 40, DB[1] - 10], [G.x - 10, G.y + gridH / 2], -20);
  const cy = G.y + gridH + 34;
  if (cached) {
    s += travel(now, 0.8, 1.8, S, C, 'list', '--c0', { bend: -20 });
    s += pulse(now, 1.8, ...C, '--cache', 30);
    s += travel(now, 2.2, 3.2, C, S, '24 rows', '--cache', { bend: -20 });
    s += text(G.x, cy, 'pages read: 0', { size: 18, weight: 600, anchor: 'start' });
    if (now >= 3.4) s += text(W / 2, H - 20, 'One lookup returns the finished list', { size: small ? 20 : 22, weight: 600 });
    return svg(s, small, W, H);
  }
  s += travel(now, ...legs.down, S, DB, 'list', '--c0', { bend: small ? -20 : 20 });
  s += pulse(now, legs.down[1], ...DB, '--db', 40);
  const pages = Math.round(plan.pages * lit / plan.cells.length);
  s += text(G.x, cy, `pages read: ${pages.toLocaleString('en-GB')} · from disk: 0`, { size: 18, weight: 600, anchor: 'start' });
  if (now >= legs.work[0]) s += text(small ? G.x : G.x, cy + 30, plan.work, { size: 17, colour: '--muted', anchor: 'start' });
  s += travel(now, ...legs.up, DB, S, '24 rows', '--c0', { bend: small ? -20 : 20 });
  if (now >= legs.up[1]) {
    s += text(W / 2, H - 20, small ? `${plan.time}, all pages in memory` : `${plan.time} measured, every page already in memory`, { size: small ? 19 : 21, weight: 600 });
  }
  return svg(s, small, W, H);
}

const alts = {
  scan: 'Without a suitable index, the server’s query for the list reads 961 database pages. Every one is already in memory, so none comes from disk, but the database still has to join, sort and keep the first 24 rows. It took 20 to 34 ms in the measured run.',
  index: 'With an index on shop, currency, price and product, the same query reads 171 pages, all in memory, and finds the rows already in price order. It took 0.7 to 0.8 ms in the measured run.',
  cached: 'With the finished list saved in an application cache, the server makes one lookup and gets the 24 rows back. The database reads no pages.',
};

export const pages = makeScene({
  title: 'Pages in memory, or the finished answer',
  duration: D * 1000,
  defaultVariant: 'scan',
  actions: [{ value: 'scan', label: 'No index' }, { value: 'index', label: 'With an index' }, { value: 'cached', label: 'Cached list' }],
  draw,
  alt: 'The list of products under £21, built by the database from pages in memory or read from an application cache.',
  altFor: v => alts[v] ?? alts.scan,
  textAlternative: `${alts.scan} ${alts.index} ${alts.cached} Each square in the drawing stands for about 13 pages.`,
  caption: 'Glaze’s list of products under £21. Every page the query needs is already in the database’s memory, and it still works through 961 of them. With an index it reads 171. From an application cache, the finished list comes back in one lookup.',
});
