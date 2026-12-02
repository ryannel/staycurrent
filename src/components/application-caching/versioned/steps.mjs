// The deterministic test of the late save, as a stepped table: after each step, what the
// source holds, what the cache holds and what Server A holds. Values match the test in
// docs/article-work/caching-collection-rewrite-2026-12-01/versioned-fills/test_late_save.py.
import { chip, path, svg, text } from '../bounce/ink.mjs';

const OLD = '--miss', A = '--c1';
export const runs = {
  token: [
    { step: 'A reserves', phone: 'A reserves', source: '£20', cache: 'filling A', held: '—', say: 'A’s lookup misses. Before reading anything, it puts its fill token in the key.' },
    { step: 'A reads the source', phone: 'A reads', source: '£20', cache: 'filling A', held: '£20', say: 'A reads the mug from the test’s source: £20.' },
    { step: 'The price commits', phone: 'Commit £22', source: '£22', cache: 'filling A', held: '£20', say: 'The test commits £22. A’s card is now old, and nothing knows yet.' },
    { step: 'The delete runs', phone: 'Delete', source: '£22', cache: 'empty', held: '£20', say: 'DEL returns 1: it removed A’s token.', result: 'DEL returned 1' },
    { step: 'A publishes', phone: 'A publishes', source: '£22', cache: 'empty', held: '£20', say: 'The publish finds no token and returns 0. The cache stays empty and A’s caller still has its card. Every check passes.', result: 'publish returned 0' },
  ],
  plain: [
    { step: 'A misses', phone: 'A misses', source: '£20', cache: 'empty', held: '—', say: 'A’s lookup misses. The plain fill reserves nothing.' },
    { step: 'A reads the source', phone: 'A reads', source: '£20', cache: 'empty', held: '£20', say: 'A reads the mug from the test’s source: £20.' },
    { step: 'The price commits', phone: 'Commit £22', source: '£22', cache: 'empty', held: '£20', say: 'The test commits £22. A’s card is now old.' },
    { step: 'The delete runs', phone: 'Delete', source: '£22', cache: 'empty', held: '£20', say: 'DEL returns 0: there was nothing to remove.', result: 'DEL returned 0' },
    { step: 'A saves', phone: 'A saves', source: '£22', cache: '£20', held: '£20', say: 'A saves its £20 card. The source says £22 and the cache says £20. The first test’s cache check would fail here; the second test asserts exactly this, and passes.', result: 'cache £20, source £22', bad: true },
  ],
};

function table(rows, step, small) {
  const W = small ? 440 : 760;
  const cols = small ? { step: 24, source: 222, cache: 318, held: 404 } : { step: 40, source: 380, cache: 530, held: 680 };
  const top = 40, gap = small ? 54 : 50, cs = small ? 16 : 16;
  let s = text(cols.step, top, 'Step', { size: 16, colour: '--muted', anchor: 'start' });
  s += text(cols.source, top, 'Source', { size: 16, colour: '--muted' });
  s += text(cols.cache, top, 'Cache', { size: 16, colour: '--muted' });
  s += text(cols.held, top, small ? 'A has' : 'A holds', { size: 16, colour: '--muted' });
  s += path(`M${cols.step - 8} ${top + 14}H${W - 16}`, { colour: '--line', width: 1 });
  rows.forEach((r, i) => {
    const y = top + 44 + i * gap;
    const current = i === step, past = i < step;
    if (!current && !past) {
      s += text(cols.step, y + 6, `${i + 1}`, { size: 17, colour: '--muted', anchor: 'start' });
      return;
    }
    if (current) s += path(`M${cols.step - 18} ${y - 16}V${y + 16}`, { colour: A, width: 3 });
    const op = current ? 1 : 0.88;
    s += text(cols.step, y + 6, `${i + 1}  ${small ? r.phone : r.step}`, { size: 17, weight: current ? 600 : 400, anchor: 'start', opacity: op });
    const cell = (x, v, colour) => v === '—' || v === 'empty'
      ? text(x, y + 6, v, { size: 17, colour: '--muted', opacity: op })
      : chip(x, y, v, colour, { size: cs, opacity: op, dash: v.startsWith('filling') ? '4 4' : '' });
    s += cell(cols.source, r.source, '--db');
    s += cell(cols.cache, r.cache, r.cache === '£20' ? OLD : r.cache.startsWith('filling') ? A : '--cache');
    s += cell(cols.held, r.held, A);
  });
  const end = top + 44 + rows.length * gap;
  const last = rows[step];
  if (last.result) s += text(W / 2, end + 14, last.result, { size: small ? 18 : 20, weight: 600, colour: last.bad ? OLD : '--ink' });
  return svg(s, small, W, end + 36);
}

export function render(variant, step) {
  const rows = runs[variant] ?? runs.token;
  return table(rows, step, false) + table(rows, step, true);
}
