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

// A value the reader should read rides on a chip. Absent values get a dashed outline.
// An unchanged value keeps readable muted text; only its outline fades.
function chip(x, y, cell, size, faded = false) {
  const w = chipWidth(cell.label, size), h = size + 11;
  const dashed = cell.kind === 'absent';
  const colour = dashed ? '--color-text-secondary' : cell.colour;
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
  return lines;
}
const svg = (body, small, width, height) => `<svg class="story-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${width} ${r1(height)}" aria-hidden="true">${body}</svg>`;

// Cell values. Identity colours say which party holds a value; teal marks a saved card.
const absent = { label: 'absent', kind: 'absent' };
const none = { label: '—', kind: 'absent' };
const missing = { label: 'missing', kind: 'absent' };
const db1 = { label: '£20 r1', colour: '--gold' };
const db2 = { label: '£22 r2', colour: '--gold' };
const card1 = { label: '£20 r1', colour: '--teal' };
const card2 = { label: '£22 r2', colour: '--teal' };
const loading = (who, token = who) => ({ label: `loading ${token}`, colour: who === 'B' ? '--blue' : '--coral' });
const holdsA = { label: '£20 r1', colour: '--coral' };
const holdsB1 = { label: '£20 r1', colour: '--blue' };
const holdsB2 = { label: '£22 r2', colour: '--blue' };
const heard = n => ({ label: `r${n}`, colour: '--purple' });

const cardColumns = [['db', 'Database'], ['key', 'P7 key'], ['a', 'Server A'], ['b', 'Server B']];
const metaColumns = [['db', 'Database'], ['meta', 'Newest heard'], ['key', 'P7 key'], ['a', 'Server A']];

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
  const opChars = small ? 46 : 32, colLeft = small ? 0 : 330;
  const colX = i => colLeft + (W - colLeft) / columns.length * (i + 0.5);
  let s = '';
  columns.forEach(([, head], i) => { s += text(colX(i), 22, head, { size: small ? 15 : 17, colour: '--color-text-secondary' }); });
  if (!small) s += text(0, 22, 'Operation', { size: 17, colour: '--color-text-secondary', anchor: 'start' });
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
      { op: '.140  Worker: DEL P7 key → 1', set: { key: absent } },
      { op: '.180  A: SET P7 key … EX 30 → OK', set: { key: card1 } },
    ],
    outcome: ['£20 is cached until 12:00:30.180, while the database says £22.'],
  },
  retained: {
    start: { db: db1, meta: heard(1), key: absent, a: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Invalidation for r2: keep the larger', set: { meta: heard(2) } },
      { op: 'Late invalidation for r1: still r2', set: {} },
      { op: 'A publishes r1: 1 < 2, refused → 0', set: {} },
    ],
    outcome: ['Refused. Nothing older than revision 2 can be saved.'],
  },
  zero: {
    start: { db: db1, meta: heard(1), key: absent, a: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Invalidation for r2: keep the larger', set: { meta: heard(2) } },
      { op: 'The revision key expires', set: { meta: missing } },
      { op: 'A publishes r1: missing read as 0, accepted → 1', set: { key: card1 } },
    ],
    outcome: ['Accepted. £20 is cached for 30 seconds.'],
  },
  unknown: {
    start: { db: db1, meta: heard(1), key: absent, a: none },
    steps: [
      { op: 'A misses and reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Invalidation for r2: keep the larger', set: { meta: heard(2) } },
      { op: 'The revision key expires', set: { meta: missing } },
      { op: 'A publishes r1: missing means unknown, refused → −1', set: {} },
    ],
    outcome: ['Refused, and so is every fill for P7 until the knowledge is rebuilt.'],
  },
  token: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: SET P7 key loading:A NX → OK', set: { key: loading('A') } },
      { op: 'B: SET P7 key loading:B NX → nil', set: { b: { label: 'no token', kind: 'absent' } } },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits: £22', set: { db: db2 } },
      { op: 'Worker: DEL P7 key → 1', set: { key: absent } },
      { op: 'A: publish with token A → 0', set: {} },
    ],
    outcome: ['Refused. The delete took A’s permission with it.'],
  },
  split: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: SET P7 key loading:A NX → OK', set: { key: loading('A') } },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'A: GET → loading:A, so A decides to write', set: {} },
      { op: 'Revision 2 commits; worker DEL → 1', set: { db: db2, key: absent } },
      { op: 'B: SET loading:B NX → OK; reads £22', set: { key: loading('B'), b: holdsB2 } },
      { op: 'A: SET P7 key £20 … XX → OK', set: { key: card1 } },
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
      { op: 'A: publish with token A → 1', set: { key: card1 } },
    ],
    outcome: ['Accepted. A new token gave new permission to an old result.'],
  },
  watch: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: WATCH P7 key (absent) → OK', set: {} },
      { op: 'A reads £20, revision 1', set: { a: holdsA } },
      { op: 'Revision 2 commits; worker DEL → 0', set: { db: db2 } },
      { op: 'A: MULTI, SET … PX 30000, EXEC → OK', set: { key: card1 } },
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
      { op: 'A: publish with token 1 → 1', set: { key: card1 } },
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
      { op: 'Primary: DEL → 1; the replica never gets it', set: { key: absent } },
      { op: 'Failover: the replica becomes primary', set: { key: loading('A') } },
      { op: 'A: publish with token A → 1', set: { key: card1 } },
    ],
    outcome: ['Accepted. The promoted copy never heard the delete.'],
  },
  delayed: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'A: reserve loading:A → OK; reads £20', set: { key: loading('A'), a: holdsA } },
      { op: 'Revision 2 commits; delivery is 2 s behind', set: { db: db2 } },
      { op: 'A: publish with token A → 1', set: { key: card1 } },
      { op: 'About 2 s later: DEL → 1', set: { key: absent } },
      { op: 'B: reserve, read £22, publish → 1', set: { key: card2, b: holdsB2 } },
      { op: 'The same DEL delivered again → 1', set: { key: absent } },
    ],
    outcome: ['£20 is served for about 2 seconds. The repeat costs one more fill.'],
  },
  replica: {
    start: { db: db1, key: absent, a: none, b: none },
    steps: [
      { op: 'Revision 2 commits on the primary', set: { db: db2 } },
      { op: 'Worker: DEL P7 key → 0', set: {} },
      { op: 'A: reserve loading:A → OK', set: { key: loading('A') } },
      { op: 'A reads a replica still at £20, revision 1', set: { a: holdsA } },
      { op: 'A: publish with token A → 1', set: { key: card1 } },
    ],
    outcome: ['Accepted, and no delete is coming: £20 stays for 30 seconds.'],
  },
};

// Database time per second for the card path at the record's production scale.
const designs = [
  { name: 'Fill token', note: 'Checks at publish: no save after a processed delete', fills: 20.4, lookup: 0, extra: 'adds a cache command per miss' },
  { name: 'Remembered maximum', note: 'Checks at publish: nothing older than the newest heard', fills: 20.4, lookup: 0, extra: 'adds a revision write per change' },
  { name: 'Revision lookup', note: 'Checks every request: current when looked up', fills: 20.4, lookup: 20, extra: '' },
];
function choose(t, small) {
  const W = small ? 440 : 820, max = 44, span = W - 4;
  const x = v => v / max * span;
  let s = text(0, 24, small ? 'Database seconds each second' : 'Database seconds each second, at 20,000 card requests a second', { size: small ? 17 : 18, colour: '--color-text-secondary', anchor: 'start' });
  let y = 66;
  const grow = ease(phase(t, 0.08, 0.55)), add = ease(phase(t, 0.6, 0.85));
  const ax = x(34), segments = [];
  for (const d of designs) {
    s += text(0, y, d.name, { size: small ? 18 : 20, weight: 600, anchor: 'start' });
    if (grow > 0.98) {
      const done = !d.lookup || add > 0.98;
      const value = d.lookup ? (done ? (small ? '40 s with lookups' : '40 s: 20 fills + 20 lookups') : '20 s') : '20 s of fills';
      s += text(W, y, value, { size: small ? 17 : 19, weight: 600, anchor: 'end' });
    }
    s += text(0, y + 24, d.note, { size: small ? 15 : 17, colour: '--color-text-secondary', anchor: 'start' });
    const by = y + 48;
    const fillEnd = x(d.fills * grow);
    if (fillEnd > 0.5) s += `<rect x="0" y="${by - 9}" width="${r1(fillEnd)}" height="18" rx="4" fill="var(--gold)"/>`;
    if (d.lookup) {
      const w = x(d.lookup * add);
      if (w > 0.5) s += `<rect x="${r1(fillEnd + 2)}" y="${by - 9}" width="${r1(w)}" height="18" rx="4" fill="var(--gold)" opacity=".45"/>`;
    }
    segments.push(by);
    if (d.extra && grow > 0.98) s += text(0, by + 32, d.extra, { size: small ? 15 : 16, colour: '--color-text-secondary', anchor: 'start' });
    y += small ? 124 : 122;
  }
  for (const by of segments) s += `<path d="M${r1(ax)} ${by - 16}V${by + 16}" stroke="var(--color-text)" stroke-width="1.8"/>`;
  s += text(ax, y - 30, 'Allowance: 34 s', { size: small ? 16 : 18, weight: 600 });
  s += `<path d="M${r1(ax)} ${y - 52}V${y - 44}" stroke="var(--color-text)" stroke-width="1.8"/>`;
  return svg(s, small, W, y - 14);
}

const both = (draw, t, ...args) => draw(clamp(t), false, ...args) + draw(clamp(t), true, ...args);
const tableScene = (columns, defaultVariant) => (t, v) => both(table, t, columns, schedules[v ?? defaultVariant]);

export const scenes = {
  late: {
    title: 'A late fill after a successful delete',
    duration: 11000,
    defaultVariant: 'late',
    alt: 'A table of five operations on P7’s key. At .050 Server A misses and reads £20, revision 1. At .100 Server B saves a £20 card. At .120 revision 2, £22, commits. At .140 the worker deletes the key and Redis replies 1. At .180 A sets its £20 card with a 30-second expiry. The cache holds £20 until 12:00:30.180 while the database holds £22.',
    caption: 'Each row is one operation, with what the database, P7’s cache key and each server hold afterwards; faded values are unchanged. Times are milliseconds after 12:00:00, invented for the example.',
    render: tableScene(cardColumns, 'late'),
  },
  knowledge: {
    title: 'A remembered revision, kept or lost',
    duration: 11000,
    defaultVariant: 'retained',
    actions: [{ value: 'retained', label: 'Kept' }, { value: 'zero', label: 'Lost, read as 0' }, { value: 'unknown', label: 'Lost, read as unknown' }],
    alt: 'A separate key remembers the newest revision heard for P7. An invalidation raises it to 2; a late invalidation for 1 leaves it at 2. Server A’s delayed revision 1 fill is refused.',
    altFor: v => v === 'zero'
      ? 'The remembered revision reaches 2, then its key expires. A delayed revision 1 fill treats the missing value as 0 and is accepted, so £20 is cached for 30 seconds.'
      : v === 'unknown'
        ? 'The remembered revision reaches 2, then its key expires. Treating the missing value as unknown refuses the delayed revision 1 fill, and every later fill for P7 until the knowledge is rebuilt.'
        : 'A separate key remembers the newest revision heard for P7. An invalidation raises it to 2; a late invalidation for 1 leaves it at 2. Server A’s delayed revision 1 fill is refused.',
    caption: 'The same delayed revision 1 fill against a remembered newest revision. The tabs keep that number, or lose it and read the gap two ways.',
    render: tableScene(metaColumns, 'retained'),
  },
  token: {
    title: 'A fill token and three look-alikes',
    duration: 12000,
    defaultVariant: 'token',
    actions: [{ value: 'token', label: 'Fill token' }, { value: 'split', label: 'Check, then write' }, { value: 'after', label: 'Reserve after reading' }, { value: 'watch', label: 'WATCH' }],
    alt: 'Server A reserves P7’s key with loading:A before reading. Server B’s reservation is refused. A reads £20, revision 2 commits and the worker deletes the key. A’s publish with token A finds no matching record and returns 0. The key stays absent.',
    altFor: v => ({
      split: 'A reserves, reads £20 and checks the record with GET in a separate call. Revision 2 commits and the key is deleted. Server B reserves and reads £22. A’s SET with XX succeeds because some record exists, overwriting B’s reservation with £20. B’s publish is refused. £20 is cached for 30 seconds.',
      after: 'A reads £20 first. Revision 2 commits and the worker’s delete finds nothing. A then reserves, which succeeds, and publishes with the new token. £20 is cached.',
      watch: 'A watches the absent key, reads £20, then revision 2 commits and the delete returns 0. A’s MULTI, SET, EXEC succeeds because deleting a missing key is not a modification. £20 is cached for 30 seconds.',
    })[v] ?? 'Server A reserves P7’s key with loading:A before reading. Server B’s reservation is refused. A reads £20, revision 2 commits and the worker deletes the key. A’s publish with token A finds no matching record and returns 0. The key stays absent.',
    caption: 'The fill token, then three implementations that pass a fill-and-read-back test. In each, the delete lands between A’s source read and its publish.',
    render: tableScene(cardColumns, 'token'),
  },
  loss: {
    title: 'Losing permission, and getting it back wrongly',
    duration: 13000,
    defaultVariant: 'expired',
    actions: [{ value: 'expired', label: 'Expired' }, { value: 'counter', label: 'Counter reset' }, { value: 'failover', label: 'Failover' }],
    alt: 'A reserves P7 and its read stalls. The reservation expires, B reserves and makes a second source read. A’s publish with token A is refused; B’s publish succeeds.',
    altFor: v => v === 'counter'
      ? 'Tokens come from a counter. A gets 1 and reads £20. Revision 2 commits, Redis restarts empty, and B also gets 1 and reads £22. A’s publish with token 1 matches B’s record and saves £20; B’s publish is then refused.'
      : v === 'failover'
        ? 'A’s reservation is copied to the replica. A reads £20, revision 2 commits, and the primary deletes the key, but the replica never receives the delete. After failover the promoted node still holds loading:A, and A’s publish saves £20.'
        : 'A reserves P7 and its read stalls. The reservation expires, B reserves and makes a second source read. A’s publish with token A is refused; B’s publish succeeds.',
    caption: 'Losing a reservation only costs work. Reusing its number, or bringing back a copy that missed the delete, restores the old card.',
    render: tableScene(cardColumns, 'expired'),
  },
  unheard: {
    title: 'What a matching token cannot know',
    duration: 12000,
    defaultVariant: 'delayed',
    actions: [{ value: 'delayed', label: 'Delete delayed' }, { value: 'replica', label: 'Replica read' }],
    alt: 'A reserves and reads £20. Revision 2 commits but its delete is two seconds behind, so A’s publish matches and saves £20. The delete arrives and removes it; B fills £22; a repeated delete removes £22 too, costing one more fill.',
    altFor: v => v === 'replica'
      ? 'Revision 2 commits and the delete finds nothing. A then reserves and reads a replica still at £20, revision 1. Its publish matches and saves £20, which stays for 30 seconds because no delete is coming.'
      : 'A reserves and reads £20. Revision 2 commits but its delete is two seconds behind, so A’s publish matches and saves £20. The delete arrives and removes it; B fills £22; a repeated delete removes £22 too, costing one more fill.',
    caption: 'A matching token proves the reservation was not revoked. It cannot show that the source has not moved on.',
    render: tableScene(cardColumns, 'delayed'),
  },
  choose: {
    title: 'Database time for each design',
    duration: 7000,
    alt: 'Bars of database seconds per second for P7-style card traffic. Fill tokens and a remembered maximum each spend about 20 seconds on fills. A revision lookup on every request adds about 20 more, about 40 in all, beyond the 34-second allowance.',
    caption: 'Database time for the card path at 20,000 requests a second and a 94% hit ratio: about 17 ms per fill and about 1 ms per revision lookup, from the shop’s invented production figures.',
    render: t => both(choose, t),
  },
};
