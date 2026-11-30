import { clamp, phase, ease } from '../bounce/scene.mjs';

// Figures for Versioned cache fills, in the ink-and-tokens style (docs/figure-style.md).
// Schedules are illustrations of command orders, not traces of a running service.
// Each schedule is a table that fills in row by row: one row per operation, one column
// per party, with the value each party holds after that operation. Unchanged values fade.

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const halo = 'paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round';

function text(x, y, value, { size = 19, weight = 400, colour = '--color-text', anchor = 'middle', opacity = 1 } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity * 100) / 100}"` : ''} style="font:${weight} ${size}px var(--font-sans);${halo}">${esc(value)}</text>`;
}
const rule = (x1, x2, y) => `<path d="M${r1(x1)} ${r1(y)}H${r1(x2)}" stroke="var(--color-rule-strong)" stroke-width="1" opacity=".5"/>`;
const chipWidth = (label, size) => Math.round(String(label).length * size * 0.56 + 18);

// A value the reader should read rides on a chip. Absent values get a dashed outline,
// in the delete's colour when a DEL removed the key. An unchanged value keeps readable
// muted text; only its outline fades.
function chip(x, y, cell, size, faded = false) {
  const w = chipWidth(cell.label, size), h = size + 11;
  const dashed = cell.kind === 'absent' || cell.kind === 'deleted';
  const colour = cell.kind === 'absent' ? '--color-text-secondary' : cell.colour;
  const ink = dashed || faded ? '--color-text-secondary' : '--color-text';
  return `<g><rect x="${r1(x - w / 2)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="${faded ? 1.2 : 1.8}"${faded ? ' stroke-opacity=".4"' : ''}${dashed ? ' stroke-dasharray="4 4"' : ''}/>`
    + `<text x="${r1(x)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(${ink})" style="font:${dashed || faded ? 400 : 600} ${size}px var(--font-sans)">${esc(cell.label)}</text></g>`;
}
function pulse(t, start, x, y, w, h, colour) {
  const p = phase(t, start, start + 0.05);
  if (p <= 0 || p >= 1) return '';
  const g = 10 * p;
  return `<rect x="${r1(x - w / 2 - g)}" y="${r1(y - h / 2 - g)}" width="${r1(w + 2 * g)}" height="${r1(h + 2 * g)}" rx="${r1(7 + g)}" fill="none" stroke="var(${colour})" stroke-width="1.5" opacity="${r1((1 - p) * 100) / 100}"/>`;
}

function wrap(value, max) {
  const lines = [];
  let line = '';
  // Keep a reply with its arrow, so "→ 1" never wraps on its own.
  const words = String(value).split(' ').reduce((all, word) => (all.length && all[all.length - 1] === '→' ? (all[all.length - 1] += ' ' + word) : all.push(word), all), []);
  for (const word of words) {
    if (line && (line + ' ' + word).length > max) { lines.push(line); line = word; }
    else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  // Never leave a short fragment, such as "→ 1" or "r2", alone on the last line.
  while (lines.length > 1 && lines[lines.length - 1].length < 8) {
    const previous = lines[lines.length - 2].split(' ');
    if (previous.length < 2) break;
    lines[lines.length - 1] = previous.pop() + ' ' + lines[lines.length - 1];
    lines[lines.length - 2] = previous.join(' ');
  }
  return lines;
}
const svg = (body, small, width, height) => `<svg class="story-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${width} ${r1(height)}" aria-hidden="true">${body}</svg>`;

// Cell values, in the introduction's colours for this race (bounce/change.mjs, Figure 5):
// amber (--db) is the source's value, wherever it has been read to; teal (--cache) is a
// useful cached card; --miss is an old card saved after the change, the late fill; and
// the delete is drawn in --c2, as the introduction draws DEL. Revisions are read from
// the chip, not the hue. Identity colours appear only where a value names an actor,
// in a reservation's token.
const absent = { label: 'absent', kind: 'absent' };
const deleted = { label: 'deleted', kind: 'deleted', colour: '--c2' };
const none = { label: '—', kind: 'absent' };
const missing = { label: 'missing', kind: 'absent' };
const db1 = { label: '£20 r1', colour: '--db' };
const db2 = { label: '£22 r2', colour: '--db' };
const card1 = { label: '£20 r1', colour: '--cache' };
const card2 = { label: '£22 r2', colour: '--cache' };
const late1 = { label: '£20 r1', colour: '--miss' };
const loading = (who, token = who) => ({ label: `loading ${token}`, colour: who === 'B' ? '--c1' : '--c0' });
const holdsA = { label: '£20 r1', colour: '--db' };
const holdsB1 = { label: '£20 r1', colour: '--db' };
const holdsB2 = { label: '£22 r2', colour: '--db' };
const heard = n => ({ label: `r${n}`, colour: '--c3' });
const noneYet = { label: 'none yet', kind: 'absent' };
const miss = { label: 'miss', kind: 'absent' };
const fromDb2 = { label: '£22 r2', colour: '--db' };
// Outcome cells for the comparison: teal keeps the old price out, --miss serves it,
// amber is work on the database, grey is what the design asks of the system.
const good = label => ({ label, colour: '--cache' });
const stale = label => ({ label, colour: '--miss' });
const dbWork = label => ({ label, colour: '--db' });
const asks = label => ({ label, colour: '--color-text-secondary' });

const cardColumns = [['db', 'Database'], ['key', 'P7 key'], ['a', 'Server A'], ['b', 'Server B']];
const metaColumns = [['db', 'Database'], ['key', 'P7 key'], ['meta', 'Newest heard', 'Newest'], ['a', 'Server A']];
const rebuildColumns = [['db', 'Database'], ['key', 'P7 key'], ['meta', 'Newest heard', 'Newest'], ['a', 'Server A'], ['b', 'Server B']];
const callerColumns = [['db', 'Database'], ['key', 'P7 key'], ['a', 'Server A'], ['browser', 'Browser'], ['merchant', 'Merchant']];
const designColumns = [['max', 'Remembered max', 'Remembered'], ['token', 'Fill token', 'Token'], ['lookup', 'Revision lookup', 'Lookup']];
const lookupColumns = [['db', 'Database'], ['r1', 'Card :r1', ':r1'], ['r2', 'Card :r2', ':r2'], ['a', 'Server A'], ['b', 'Server B']];

// Fill in carried-over values, and mark which cells changed at each step.
function resolve(columns, start, steps) {
  let current = { ...start };
  return steps.map((step, i) => {
    const next = { ...current, ...step.set };
    const changed = Object.fromEntries(columns.map(([id]) => [id, i === 0 ? next[id] !== none : Boolean(step.set && id in step.set)]));
    current = next;
    return { op: step.op, cells: next, changed };
  });
}

function table(t, small, columns, model) {
  const rows = resolve(columns, model.start, model.steps);
  const W = small ? 440 : 820;
  const opSize = small ? 17 : 18, chipSize = small ? 16 : 17, chipH = chipSize + 11;
  // Five columns on desktop need a narrower operation column.
  const wide = !small && columns.length > 4;
  const opChars = small ? 46 : wide ? 29 : 32, colLeft = small ? 0 : wide ? 290 : 330;
  const colX = i => colLeft + (W - colLeft) / columns.length * (i + 0.5);
  let s = '';
  columns.forEach(([, head, short], i) => { s += text(colX(i), 22, small && short ? short : head, { size: small ? 15 : wide ? 16 : 17, colour: '--color-text-secondary' }); });
  if (!small) s += text(0, 22, model.head ?? 'Operation', { size: 17, colour: '--color-text-secondary', anchor: 'start' });
  let y = 42;
  const n = rows.length;
  rows.forEach((row, i) => {
    const at = 0.03 + i * 0.84 / n, shown = phase(t, at, at + 0.035);
    const lines = wrap(row.op, opChars);
    const chipY = small ? y + lines.length * 21 + 22 : y + 20;
    const height = small ? lines.length * 21 + 22 + chipH / 2 + 14 : Math.max(lines.length * 22, chipH) + 18;
    if (shown > 0) {
      s += `<g opacity="${r1(ease(shown) * 100) / 100}">`;
      lines.forEach((line, j) => { s += text(small ? 2 : 0, y + (small ? 18 : 26) + j * (small ? 21 : 22), line, { size: opSize, anchor: 'start' }); });
      columns.forEach(([id], k) => {
        const cell = row.cells[id] ?? none;
        if (cell === none) { s += text(colX(k), chipY + 6, '—', { size: chipSize, colour: '--color-text-secondary', opacity: 0.5 }); return; }
        s += chip(colX(k), chipY, cell, chipSize, !row.changed[id]);
        if (row.changed[id] && cell.kind !== 'absent') s += pulse(t, at, colX(k), chipY, chipWidth(cell.label, chipSize), chipH, cell.colour);
      });
      s += '</g>';
    }
    y += height;
    if (i < n - 1 && shown > 0) s += rule(0, W, y - 4);
  });
  y += 14;
  const outcome = model.outcome.flatMap(line => wrap(line, small ? 40 : 72));
  const shown = phase(t, 0.9, 0.95);
  if (shown > 0) outcome.forEach((line, j) => { s += text(small ? 2 : 0, y + 20 + j * 26, line, { size: small ? 18 : 20, weight: 600, anchor: 'start', opacity: ease(shown) }); });
  // Height is fixed by the full table, so the frame does not grow during playback.
  return svg(s, small, W, y + outcome.length * 26 + 12);
}

// The schedules. Each is the parent's race with one thing changed.
const schedules = {
  late: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: '.050  A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: '.100  B, which missed earlier, saves its card', set: { key: card1, b: holdsB1 } },
      { op: '.120  Revision 2 commits: £22', set: { db: db2 } },
      { op: '.140  Worker: DEL P7 key → 1, removing B’s card', set: { key: deleted } },
      { op: '.143  B misses again, reads £22, revision 2, and saves it at .163', set: { key: card2, b: holdsB2 } },
      { op: '.180  A: SET P7 key … EX 30 → OK', set: { key: late1 } },
    ],
    outcome: ['A saved last. £20 is cached until 12:00:30.180, while the database says £22.'],
  },
  retained: {
    start: { db: db1, key: absent, meta: noneYet, a: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Invalidation for r2 creates the number', set: { meta: heard(2) } },
      { op: 'Late invalidation for r1: keep the larger', set: {} },
      { op: 'A publishes r1: 1 < 2, refused → 0', set: {} },
    ],
    outcome: ['Refused. Nothing older than revision 2 can be saved.'],
  },
  zero: {
    start: { db: db1, key: absent, meta: noneYet, a: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Invalidation for r2 creates the number', set: { meta: heard(2) } },
      { op: 'The revision key expires', set: { meta: missing } },
      { op: 'A publishes r1: missing read as nothing heard → 1', set: { key: late1 } },
    ],
    outcome: ['Accepted. £20 is cached for 30 seconds.'],
  },
  unknown: {
    start: { db: db1, key: absent, meta: noneYet, a: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Invalidation for r2 creates the number', set: { meta: heard(2) } },
      { op: 'The revision key expires', set: { meta: missing } },
      { op: 'A publishes r1: missing read as unknown → −1', set: {} },
    ],
    outcome: ['Refused. But so is every fill for a product that has no number yet.'],
  },
  // Figure 3: after an empty restart.
  blocked: {
    start: { db: db1, key: absent, meta: noneYet, a: none, b: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits; its invalidation records r2', set: { db: db2, meta: heard(2) } },
      { op: 'Redis restarts empty', set: { meta: missing } },
      { op: 'A publishes r1: missing, so unknown → −1', set: {} },
      { op: 'B misses and reads £22, revision 2', set: { b: holdsB2 } },
      { op: 'B publishes r2: missing, so unknown → −1', set: {} },
    ],
    outcome: ['Safe, but nothing can be saved: P7 stays a miss until its number is rebuilt.'],
  },
  rebuild: {
    start: { db: db1, key: absent, meta: missing, a: none, b: none },
    steps: [
      { op: 'After the restart, B reads revision 1 to rebuild', set: { b: holdsB1 } },
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Old script: no number to raise, so r2 is dropped', set: {} },
      { op: 'B writes the rebuilt number: r1', set: { meta: heard(1) } },
      { op: 'A publishes r1: 1 is not below 1 → 1', set: { key: late1 } },
    ],
    outcome: ['£20 is cached for 30 seconds. So the invalidation must create a missing number: with r2 recorded, A’s publish → 0.'],
  },
  runid: {
    start: { db: db1, key: absent, meta: noneYet, a: none, b: none },
    steps: [
      { op: 'A notes run_id X, reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits; its invalidation records r2', set: { db: db2, meta: heard(2) } },
      { op: 'Redis restarts empty: run_id is now Y', set: { meta: missing } },
      { op: 'A publishes r1: noted X, now Y → −1', set: {} },
      { op: 'B notes Y, reads £22, revision 2', set: { b: holdsB2 } },
      { op: 'B publishes r2: still Y, nothing heard → 1', set: { key: card2 } },
    ],
    outcome: ['Only the read from before the restart is refused. B’s card is saved, so P7 refills like any cold cache.'],
  },
  // A number lost while the server keeps running: run_id cannot see it.
  sameRun: {
    start: { db: db1, key: absent, meta: noneYet, a: none, b: none },
    steps: [
      { op: 'A notes run_id X, reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits; its invalidation records r2', set: { db: db2, meta: heard(2) } },
      { op: 'The number expires, is evicted or is flushed', set: { meta: missing } },
      { op: 'No restart, so run_id is still X', set: {} },
      { op: 'A publishes r1: still X, nothing heard → 1', set: { key: late1 } },
    ],
    outcome: ['£20 is cached for 30 seconds. run_id changes only on a restart, so the number must never expire, be evicted or be flushed.'],
  },
  token: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: SET P7 key loading:A NX → OK', set: { key: loading('A') } },
      { op: 'B: SET P7 key loading:B NX → nil', set: { b: { label: 'no token', kind: 'absent' } } },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Worker: DEL P7 key → 1', set: { key: deleted } },
      { op: 'A: publish with token A → 0', set: {} },
    ],
    outcome: ['Refused. The delete took A’s permission with it.'],
  },
  readback: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'Test: A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'A: plain SET P7 key £20 … EX 30 → OK', set: { key: card1 } },
      { op: 'Test: GET P7 key → £20, revision 1: pass', set: {} },
    ],
    outcome: ['Passes with no check at all: nothing happened between the read and the write.'],
  },
  split: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: SET P7 key loading:A NX → OK', set: { key: loading('A') } },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'A: GET → loading:A, so A decides to write', set: {} },
      { op: 'Revision 2 commits; worker DEL → 1', set: { db: db2, key: deleted } },
      { op: 'B: SET loading:B NX → OK; reads £22', set: { key: loading('B'), b: holdsB2 } },
      { op: 'A: SET P7 key £20 … XX → OK', set: { key: late1 } },
      { op: 'B: publish with token B → 0', set: {} },
    ],
    outcome: ['A overwrote B’s reservation. £20 is cached for 30 seconds.'],
  },
  after: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits; worker DEL → 0', set: { db: db2 } },
      { op: 'A: SET P7 key loading:A NX → OK', set: { key: loading('A') } },
      { op: 'A: publish with token A → 1', set: { key: late1 } },
    ],
    outcome: ['Accepted. A new token gave new permission to an old result.'],
  },
  watch: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: WATCH P7 key (absent) → OK', set: {} },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits; worker DEL → 0', set: { db: db2 } },
      { op: 'A: MULTI, SET … PX 30000, EXEC → OK', set: { key: late1 } },
    ],
    outcome: ['Accepted. Deleting a missing key changes nothing, so EXEC runs.'],
  },
  expired: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: reserve loading:A → OK', set: { key: loading('A') } },
      { op: 'A starts reading; the read stalls', set: { a: { label: 'reading', kind: 'absent' } } },
      { op: 'A’s reservation expires', set: { key: absent } },
      { op: 'B: reserve loading:B → OK', set: { key: loading('B') } },
      { op: 'B reads £20, revision 1 (second source read)', set: { b: holdsB1 } },
      { op: 'A’s read returns £20, revision 1', set: { a: holdsA } },
      { op: 'A: publish with token A → 0', set: {} },
      { op: 'B: publish with token B → 1', set: { key: card1 } },
    ],
    outcome: ['Two source reads; only B’s result is saved.'],
  },
  counter: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: INCR counter → 1; reserve loading:1', set: { key: loading('A', '1') } },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Redis restarts empty', set: { key: absent } },
      { op: 'B: INCR counter → 1; reserve loading:1', set: { key: loading('B', '1') } },
      { op: 'B reads £22, revision 2', set: { b: holdsB2 } },
      { op: 'A: publish with token 1 → 1', set: { key: late1 } },
      { op: 'B: publish with token 1 → 0', set: {} },
    ],
    outcome: ['The repeated number let A’s old card in and locked B’s out.'],
  },
  failover: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A reserves loading:A; the replica copies it', set: { key: loading('A') } },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Primary: DEL → 1; the replica never gets it', set: { key: deleted } },
      { op: 'Failover: the replica becomes primary', set: { key: loading('A') } },
      { op: 'A: publish with token A → 1', set: { key: late1 } },
    ],
    outcome: ['Accepted. The promoted copy never heard the delete.'],
  },
  checked: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A reserves loading:A@X on run_id X; the replica copies it', set: { key: loading('A', 'A@X') } },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Primary: DEL → 1; the replica never gets it', set: { key: deleted } },
      { op: 'Failover: the replica, run_id Y, becomes primary', set: { key: loading('A', 'A@X') } },
      { op: 'A: publish with token A on run_id Y → 0', set: {} },
    ],
    outcome: ['Refused. The copied record names run_id X, and this node is run_id Y.'],
  },
  delayed: {
    start: { db: db1, key: absent, a: none, browser: none, merchant: none },
    steps: [
      { op: 'A: reserve loading:A → OK; reads £20', set: { key: loading('A'), a: holdsA } },
      { op: 'Revision 2 commits; delivery is 2 s behind', set: { db: db2 } },
      { op: 'A: publish with token A → 1', set: { key: late1, browser: late1, merchant: fromDb2 } },
      { op: 'About 2 s later: DEL → 1', set: { key: deleted, browser: miss } },
      { op: 'B: reserve, read £22, publish → 1', set: { key: card2, browser: card2, merchant: card2 } },
      { op: 'Worker crashed before marking it done: same DEL again → 1', set: { key: deleted, browser: miss, merchant: fromDb2 } },
    ],
    outcome: ['Browsers get £20 for about 2 s; the merchant gets £22 throughout. The redelivered DEL removed a good card: wasted work, not a fix.'],
  },
  replicaLate: {
    start: { db: db1, key: absent, a: none, browser: none, merchant: none },
    steps: [
      { op: 'Revision 2 commits; delivery is 2 s behind', set: { db: db2 } },
      { op: 'A: reserve; reads a replica still at £20, r1', set: { key: loading('A'), a: holdsA } },
      { op: 'A: publish with token A → 1', set: { key: late1, browser: late1, merchant: fromDb2 } },
      { op: 'About 2 s later: DEL → 1', set: { key: deleted, browser: miss } },
      { op: 'B: reserve; the replica is still at r1; publish → 1', set: { key: late1, browser: late1 } },
      { op: 'Worker crashed before marking it done: same DEL again → 1', set: { key: deleted, browser: miss } },
    ],
    outcome: ['B read the lagging replica too, so B saved £20 again. The replica, not the token, decided that; the redelivery only happened to remove it.'],
  },
  replica: {
    start: { db: db1, key: absent, a: none, browser: none, merchant: none },
    steps: [
      { op: 'Revision 2 commits on the primary', set: { db: db2 } },
      { op: 'Worker: DEL P7 key → 0', set: {} },
      { op: 'A: reserve loading:A → OK', set: { key: loading('A') } },
      { op: 'A reads a replica still at £20, revision 1', set: { a: holdsA } },
      { op: 'A: publish with token A → 1', set: { key: late1, browser: late1, merchant: fromDb2 } },
    ],
    outcome: ['No delete is coming: browsers get £20 for 30 s plus the replica’s lag. The merchant gets £22.'],
  },
  // Figure 7: one situation per row, one design per column.
  designs: {
    head: 'Situation',
    start: { max: none, token: none, lookup: none },
    steps: [
      { op: 'Old fill lands after a processed delete', set: { max: good('refused'), token: good('refused'), lookup: good('never read') } },
      { op: 'The delete arrives 2 s late', set: { max: stale('£20 for 2 s'), token: stale('£20 for 2 s'), lookup: good('£22 at once') } },
      { op: 'Fill read from a lagging replica after the delete', set: { max: good('refused'), token: stale('£20 for 30 s'), lookup: good('never read') } },
      { op: 'FLUSHALL, eviction or expiry: same run_id', set: { max: stale('£20 for 30 s'), token: good('refused'), lookup: good('unaffected') } },
      { op: 'Failover during a fill, run_id checked', set: { max: good('refused'), token: good('refused'), lookup: good('unaffected') } },
      { op: 'Failover loses the delete of a saved old card', set: { max: stale('£20 ≤ 30 s'), token: stale('£20 ≤ 30 s'), lookup: good('never read') } },
      { op: 'Invalidations replayed to the new primary', set: { max: good('removed'), token: good('removed'), lookup: asks('not needed') } },
      { op: 'Writers must supply', set: { max: asks('commit order'), token: asks('nothing'), lookup: asks('card revision') } },
      { op: 'Added work each second', set: { max: asks('1 write/edit'), token: asks('0–1,200 Redis'), lookup: dbWork('20,000 primary') } },
      { op: 'Each hit waits for', set: { max: asks('Redis'), token: asks('Redis'), lookup: dbWork('the primary') } },
    ],
    outcome: ['Both publish-time designs are cheap. The token is safe when Redis forgets; the remembered maximum also refuses a lagging replica.'],
  },
  // Figure 7, second tab: the parent's design at work. Cards are saved under the revision
  // they hold, and each request asks the primary which revision to read.
  lookupRun: {
    start: { db: db1, r1: absent, r2: absent, a: none, b: none },
    steps: [
      { op: 'A: primary says 1; :r1 misses; A reads £20', set: { a: holdsA } },
      { op: 'Revision 2 commits; its delete is 2 s late', set: { db: db2 } },
      { op: 'B asks the primary: current revision is 2', set: { b: { label: 'wants r2', colour: '--db' } } },
      { op: 'B: :r2 misses, so B reads £22 and saves :r2', set: { r2: card2, b: holdsB2 } },
      { op: 'A saves its late £20 card under :r1', set: { r1: card1 } },
      { op: 'Next request: primary says 2; :r2 gives £22', set: {} },
    ],
    outcome: ['£22 is served at once and the £20 card is never read, at the price of one primary query on every request.'],
  },
};

const both = (draw, t, ...args) => draw(clamp(t), false, ...args) + draw(clamp(t), true, ...args);
const tableScene = (columns, defaultVariant) => (t, v) => both(table, t, columns, schedules[v ?? defaultVariant]);

export const scenes = {
  late: {
    title: 'A late fill after a successful delete',
    duration: 11000,
    defaultVariant: 'late',
    alt: 'A table of six operations on P7’s key. At .050 Server A misses and reads £20, revision 1. At .100 Server B saves a £20 card. At .120 revision 2, £22, commits. At .140 the worker deletes the key and Redis replies 1. At .143 B misses again, reads £22, revision 2, and saves it at .163. At .180 A, which stalled, sets its £20 card with a 30-second expiry, replacing B’s £22 card. A saved last, so the cache holds £20 until 12:00:30.180 while the database holds £22.',
    caption: 'P7 is the blue mug, and its cached product card lives in one Redis key. Each row is one operation, with what the database, that key and each server hold afterwards; faded values are unchanged. Amber is the database’s value, wherever it has been read to; teal is a current cached card; the dashed outline in the delete’s colour is the key a DEL emptied; red is the old card saved after the change. DEL replies with the number of keys it removed, and EX 30 sets a 30-second expiry. Times are milliseconds after 12:00:00.',
    render: tableScene(cardColumns, 'late'),
  },
  knowledge: {
    title: 'A remembered revision, kept or lost',
    duration: 11000,
    defaultVariant: 'retained',
    actions: [{ value: 'retained', label: 'Kept' }, { value: 'zero', label: 'Lost, read as 0' }, { value: 'unknown', label: 'Lost, read as unknown' }],
    alt: 'A second Redis key remembers the newest revision heard for P7. The invalidation for revision 2 creates it at 2; a late invalidation for 1 leaves it at 2. Server A’s delayed revision 1 fill is refused.',
    altFor: v => v === 'zero'
      ? 'The invalidation for revision 2 creates the remembered number at 2, then the key expires. A delayed revision 1 fill reads the missing number as nothing heard and is accepted, so £20 is cached for 30 seconds.'
      : v === 'unknown'
        ? 'The invalidation for revision 2 creates the remembered number at 2, then the key expires. Reading the missing number as unknown refuses the delayed revision 1 fill, but would also refuse every fill for a product that has no number yet.'
        : 'A second Redis key remembers the newest revision heard for P7. The invalidation for revision 2 creates it at 2; a late invalidation for 1 leaves it at 2. Server A’s delayed revision 1 fill is refused.',
    caption: 'Newest heard is a second Redis key holding the highest revision any invalidation has reported for P7. The same delayed revision 1 fill meets it kept, then lost and read two ways; neither reading works, so the number must not be lost. A publish replies 1 when it saves, 0 when the fill is older, and −1 when it refuses for lack of knowledge.',
    render: tableScene(metaColumns, 'retained'),
  },
  rebuild: {
    title: 'After an empty restart',
    duration: 13000,
    defaultVariant: 'blocked',
    actions: [{ value: 'blocked', label: 'Missing means unknown' }, { value: 'rebuild', label: 'Rebuild, old script' }, { value: 'runid', label: 'run_id checked' }, { value: 'sameRun', label: 'Lost, no restart' }],
    alt: 'Server A reads revision 1, revision 2 commits and its invalidation records 2, then Redis restarts empty. With every missing number treated as unknown, A’s publish and Server B’s current revision 2 publish are both refused, so nothing can be cached.',
    altFor: v => v === 'rebuild'
      ? 'With an old invalidation script that only raises existing numbers: after the restart, Server B reads revision 1 from the primary to rebuild P7’s number. Revision 2 commits, and its invalidation finds no number and drops it. B then writes 1, and A’s revision 1 fill passes, so £20 is cached for 30 seconds. An invalidation that creates the missing number would have recorded 2 and refused A.'
      : v === 'runid'
        ? 'A notes run_id X before reading revision 1. Revision 2 commits and is recorded, then Redis restarts empty with run_id Y. A’s publish is refused because the run_id changed; B, which noted Y and read revision 2, publishes.'
        : v === 'sameRun'
          ? 'A notes run_id X before reading revision 1. Revision 2 commits and is recorded, then the number expires, is evicted or is flushed without a restart, so run_id is still X. A’s publish passes and £20 is cached for 30 seconds, so the number must never expire, be evicted or be flushed.'
          : 'Server A reads revision 1, revision 2 commits and its invalidation records 2, then Redis restarts empty. With every missing number treated as unknown, A’s publish and Server B’s current revision 2 publish are both refused, so nothing can be cached.',
    caption: 'After an empty restart every number is missing. Treating that as unknown blocks every fill. Rebuilding by reading the primary, with an old invalidation script that skips a missing number, loses an invalidation that lands between the read and the write. Noting Redis’s run_id before the read refuses only the reads from before the restart; a number lost without a restart keeps the same run_id and goes unseen.',
    render: tableScene(rebuildColumns, 'blocked'),
  },
  token: {
    title: 'A fill token, the read-back test and three look-alikes',
    duration: 12000,
    defaultVariant: 'token',
    actions: [{ value: 'token', label: 'Fill token' }, { value: 'readback', label: 'Read-back test' }, { value: 'split', label: 'Check, then write' }, { value: 'after', label: 'Reserve after reading' }, { value: 'watch', label: 'WATCH' }],
    alt: 'Server A reserves P7’s key with loading:A before reading. Server B’s reservation is refused. A reads £20, revision 2 commits and the worker deletes the key. A’s publish with token A finds no matching record and returns 0. The key stays absent.',
    altFor: v => ({
      readback: 'A test reads £20, revision 1, saves it with a plain SET and reads it back. It passes, because nothing happened between the read and the write, so it cannot tell a checked publish from no check at all.',
      split: 'A reserves, reads £20 and checks the record with GET in a separate call. Revision 2 commits and the key is deleted. Server B reserves and reads £22. A’s SET with XX succeeds because some record exists, overwriting B’s reservation with £20. B’s publish is refused. £20 is cached for 30 seconds.',
      after: 'A reads £20 first. Revision 2 commits and the worker’s delete finds nothing. A then reserves, which succeeds, and publishes with the new token. £20 is cached.',
      watch: 'A watches the absent key, reads £20, then revision 2 commits and the delete returns 0. A’s MULTI, SET, EXEC succeeds because deleting a missing key is not a modification. £20 is cached for 30 seconds.',
    })[v] ?? 'Server A reserves P7’s key with loading:A before reading. Server B’s reservation is refused. A reads £20, revision 2 commits and the worker deletes the key. A’s publish with token A finds no matching record and returns 0. The key stays absent.',
    caption: 'NX sets the key only if it is absent, and nil means it was refused; XX sets it only if it exists. A publish replies 1 when it saves and 0 when it refuses. The read-back test passes even for a plain SET. The three look-alikes pass it too, but each fails once the delete is forced between A’s read and its publish.',
    render: tableScene(cardColumns, 'token'),
  },
  loss: {
    title: 'Losing permission, and getting it back wrongly',
    duration: 13000,
    defaultVariant: 'expired',
    actions: [{ value: 'expired', label: 'Expired' }, { value: 'counter', label: 'Counter reset' }, { value: 'failover', label: 'Failover' }, { value: 'checked', label: 'Failover, run_id checked' }],
    alt: 'A reserves P7 and its read stalls. The reservation expires, B reserves and makes a second source read. A’s publish with token A is refused; B’s publish succeeds.',
    altFor: v => v === 'counter'
      ? 'Tokens come from a counter. A gets 1 and reads £20. Revision 2 commits, Redis restarts empty, and B also gets 1 and reads £22. A’s publish with token 1 matches B’s record and saves £20; B’s publish is then refused.'
      : v === 'failover'
        ? 'A’s reservation is copied to the replica. A reads £20, revision 2 commits, and the primary deletes the key, but the replica never receives the delete. After failover the promoted node still holds loading:A, and A’s publish saves £20.'
        : v === 'checked'
          ? 'A’s reservation, loading:A@X, records the primary’s run_id X and is copied to the replica. The delete never reaches the replica, which becomes primary with run_id Y. A’s publish is refused because the copied record names X and this node is Y.'
          : 'A reserves P7 and its read stalls. The reservation expires, B reserves and makes a second source read. A’s publish with token A is refused; B’s publish succeeds.',
    caption: 'Losing a reservation only costs work. Reusing its number, or bringing back a copy that missed the delete, restores the old card, unless the record names the run_id of the node that issued it.',
    render: tableScene(cardColumns, 'expired'),
  },
  unheard: {
    title: 'What a matching token cannot know',
    duration: 12000,
    defaultVariant: 'delayed',
    actions: [{ value: 'delayed', label: 'Delete delayed' }, { value: 'replicaLate', label: 'Replica, delete late' }, { value: 'replica', label: 'Replica, delete done' }],
    alt: 'A reserves and reads £20. Revision 2 commits but its delete is two seconds behind, so A’s publish matches and saves £20, which browsers receive while the merchant reads £22 from the database. The delete removes it; B fills £22; a worker that crashed before marking the delete done delivers it again, removing £22 too and costing one more fill.',
    altFor: v => v === 'replicaLate'
      ? 'Revision 2 commits but its delete is two seconds behind. A reserves, reads a lagging replica at revision 1 and publishes £20. The delete removes it, but B also reads the lagging replica and publishes £20 again, so the delete redelivered by a crashed worker happens to remove an old card; the replica, not the token, decided what B saved. The merchant reads £22 from the database throughout.'
      : v === 'replica'
        ? 'Revision 2 commits and the delete finds nothing. A then reserves, reads a replica still at £20, revision 1, and publishes. Browsers get £20 for 30 seconds plus the replica’s lag; the merchant reads £22 from the database.'
        : 'A reserves and reads £20. Revision 2 commits but its delete is two seconds behind, so A’s publish matches and saves £20, which browsers receive while the merchant reads £22 from the database. The delete removes it; B fills £22; a worker that crashed before marking the delete done delivers it again, removing £22 too and costing one more fill.',
    caption: 'Browser is what a public reader gets from P7’s key. Merchant is the read-back after the edit, which takes only revision 2 or later and otherwise reads the database: amber is a database read, teal a current cached card, and red an old card saved after the change. An outbox worker that crashes after deleting but before marking its work done delivers the same DEL again. A matching token proves the reservation was not revoked; it cannot show that the source has not moved on.',
    render: tableScene(callerColumns, 'delayed'),
  },
  choose: {
    title: 'Three designs in the same situations',
    duration: 14000,
    defaultVariant: 'designs',
    actions: [{ value: 'designs', label: 'Compare' }, { value: 'lookupRun', label: 'Lookup at work' }],
    alt: 'A comparison of three designs for P7’s card. An old fill after a processed delete: the remembered maximum and the fill token refuse it, and the revision lookup never reads it. A delete 2 seconds late: both publish-time designs serve £20 for 2 seconds, the lookup serves £22 at once. A fill read from a lagging replica after the delete: the remembered maximum refuses it, the token serves £20 for 30 seconds, and the lookup never reads it. FLUSHALL, eviction or expiry without a restart, so the run_id is unchanged: the remembered maximum serves £20 for 30 seconds, the token refuses, the lookup is unaffected. A failover during a fill: with the run_id check both publish-time designs refuse; the lookup is unaffected. A failover that loses the delete of an old card already saved: both publish-time designs serve £20 for up to 30 seconds, until invalidations are replayed to the new primary, which removes it; the lookup never reads it. Writers must supply commit-order revisions for the remembered maximum, nothing for the token, and a whole-card revision for the lookup. Added work: one Redis write per edit; up to about 1,200 Redis commands a second, none if the reservation is folded into the miss lookup; or 20,000 primary queries a second. Each hit waits for Redis, Redis, or the primary.',
    altFor: v => v === 'lookupRun'
      ? 'The revision lookup at work. Server A asks the primary for P7’s current revision, gets 1, misses on :r1 and reads £20, revision 1. Revision 2 commits and its delete is 2 seconds late. Server B asks the primary for the current revision, gets 2, misses on :r2, reads £22 and saves it under :r2. A’s late £20 card is saved under :r1, which no request selects. The next request asks the primary, gets 2 and reads £22 from :r2. £22 is served at once, at the cost of one primary query on every request.'
      : scenes.choose.alt,
    caption: 'Compare: each row is one situation for P7’s public card, and each column a design. Teal cells keep the old price out, red cells serve it, amber cells are work on the database, and grey cells are what the design asks of the system. Added work counts the fleet’s 1,200 misses a second, none if the reservation is folded into the miss lookup, and its 20,000 card requests a second. Lookup at work: each card is saved under the revision it holds, and each request asks the primary which revision to read.',
    render: (t, v) => v === 'lookupRun' ? both(table, t, lookupColumns, schedules.lookupRun) : both(table, t, designColumns, schedules.designs),
  },
};
