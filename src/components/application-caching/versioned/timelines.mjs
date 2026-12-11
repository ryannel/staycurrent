// Lane timelines for "Versioned cache fills". Each scene is one schedule (or a few, as
// variants) on the lanes from lanes.mjs. Times in the late-save scenes are ms after the
// mug's card expires; the others use an unscaled order of events.
import { makeScene } from '../bounce/ink.mjs';
import { laneDraw } from './lanes.mjs';

// Server A is blue, B plum and C ink; red (--miss) marks only a card that no longer
// matches the database, or a refusal.
const OLD = '--miss', GOOD = '--cache', A = '--c1', B = '--c3', UPD = '--c2', C = '--ink';
const ms = v => (v ? `${v} ms` : '0');

// ---- The late save, and its replay with a fill token -------------------------------
const lateLanes = [
  { id: 'change', name: 'Price change' },
  { id: 'db', name: 'Database' },
  { id: 'cache', name: 'Cache' },
  { id: 'a', name: 'Server A' },
  { id: 'b', name: 'Server B' },
  { id: 'c', name: 'Server C' },
];
const dbAndChange = (del = 64, delLabel = 'delete') => [
  { kind: 'bar', lane: 'db', from: 0, to: 60, colour: '--db', opacity: 0.45, label: '£20' },
  { kind: 'bar', lane: 'db', from: 60, to: 200, colour: '--db', label: '£22', dx: 20, phoneDx: 16 },
  { kind: 'chip', lane: 'change', at: 60, label: 'commit £22', colour: UPD, anchor: 'end', dx: -3 },
  { kind: 'link', at: 60, from: 'change', to: 'db', colour: UPD },
  { kind: 'chip', lane: 'change', at: del, label: delLabel, colour: UPD, anchor: del > 150 ? 'end' : 'start', dx: del > 150 ? -3 : 3 },
  { kind: 'link', at: del, from: 'change', to: 'cache', colour: UPD, dash: '3 4' },
];
const late = {
  plain: {
    items: [
      ...dbAndChange(),
      { kind: 'bar', lane: 'a', from: 0, to: 150, colour: A, opacity: 0.3 },
      { kind: 'chip', lane: 'a', at: 0, label: 'misses, reads £20', phone: 'reads £20', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 95, label: 'paused', colour: '--muted' },
      { kind: 'chip', lane: 'a', at: 150, label: 'saves £20', colour: A },
      { kind: 'bar', lane: 'b', from: 4, to: 24.4, colour: B, opacity: 0.3 },
      { kind: 'chip', lane: 'b', at: 4, label: 'misses, reads £20, saves', phone: 'reads £20, saves', colour: B, anchor: 'start' },
      { kind: 'bar', lane: 'c', from: 64, to: 84.4, colour: C, opacity: 0.3 },
      { kind: 'chip', lane: 'c', at: 64, label: 'misses, reads £22, saves', phone: 'reads £22, saves', colour: C, anchor: 'start' },
      { kind: 'bar', lane: 'cache', from: 24.4, to: 60, colour: GOOD, label: '£20' },
      { kind: 'bar', lane: 'cache', from: 60, to: 64, colour: OLD },
      { kind: 'bar', lane: 'cache', from: 84.4, to: 150, colour: GOOD, label: '£22' },
      { kind: 'bar', lane: 'cache', from: 150, to: 200, colour: OLD, label: '£20 for 30 s', phoneDx: -40, open: true },
    ],
    outcome: ['The cache holds £20 for 30 s; the database says £22', 'Cache £20 for 30 s · database £22'],
    alt: 'Times after the mug’s card expires. Server A misses and reads £20, then pauses. Server B misses, reads £20 and saves it. At 60 ms the price change commits £22, and the delete removes B’s card. Server C misses, reads £22 and saves it. At 150 ms Server A resumes and saves its £20 card over C’s, and the old price stays cached for 30 seconds.',
  },
  token: {
    items: [
      ...dbAndChange(),
      { kind: 'bar', lane: 'a', from: 0, to: 150, colour: A, opacity: 0.3 },
      { kind: 'chip', lane: 'a', at: 0, label: 'reserves, reads £20', phone: 'reserves', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 95, label: 'paused', colour: '--muted' },
      { kind: 'chip', lane: 'a', at: 150, label: 'refused', colour: OLD },
      { kind: 'bar', lane: 'b', from: 4, to: 24.4, colour: B, opacity: 0.3 },
      { kind: 'chip', lane: 'b', at: 4, label: 'misses, reads £20, no save', phone: 'reads £20, no save', colour: B, anchor: 'start' },
      { kind: 'bar', lane: 'c', from: 64, to: 84.4, colour: C, opacity: 0.3 },
      { kind: 'chip', lane: 'c', at: 64, label: 'reserves, reads £22, saves', phone: 'reserves, saves £22', colour: C, anchor: 'start' },
      { kind: 'bar', lane: 'cache', from: 0.4, to: 64, colour: A, ghost: true, label: 'filling A' },
      { kind: 'bar', lane: 'cache', from: 64.5, to: 84.4, colour: C, ghost: true, label: 'filling C', phone: '' },
      { kind: 'bar', lane: 'cache', from: 84.4, to: 200, colour: GOOD, label: '£22', dx: 42, phoneDx: 0, open: true },
    ],
    outcome: ['A’s late £20 is refused; the cache keeps £22', 'Late £20 refused · cache keeps £22'],
    alt: 'The same schedule with a fill token. Server A reserves the key with its token, reads £20 and pauses. Server B finds the token, so it reads £20 for its own caller and saves nothing. The price change commits £22 and the delete removes A’s token. Server C reserves, reads £22 and saves it. At 150 ms A’s save is refused, and the cache keeps £22.',
  },
  'late-delete': {
    items: [
      ...dbAndChange(165, 'delete, late'),
      { kind: 'bar', lane: 'a', from: 0, to: 150, colour: A, opacity: 0.3 },
      { kind: 'chip', lane: 'a', at: 0, label: 'reserves, reads £20', phone: 'reserves', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 95, label: 'paused', colour: '--muted' },
      { kind: 'chip', lane: 'a', at: 150, label: 'saves £20', colour: A, dx: -14 },
      { kind: 'bar', lane: 'b', from: 4, to: 24.4, colour: B, opacity: 0.3 },
      { kind: 'chip', lane: 'b', at: 4, label: 'misses, reads £20, no save', phone: 'reads £20, no save', colour: B, anchor: 'start' },
      { kind: 'bar', lane: 'c', from: 64, to: 84.4, colour: C, opacity: 0.3 },
      { kind: 'chip', lane: 'c', at: 64, label: 'misses, reads £22, no save', phone: 'reads £22, no save', colour: C, anchor: 'start' },
      { kind: 'bar', lane: 'cache', from: 0.4, to: 150, colour: A, ghost: true, label: 'filling A' },
      { kind: 'bar', lane: 'cache', from: 150, to: 165, colour: OLD, label: '£20', dx: -46, phoneDx: -50 },
    ],
    outcome: ['Nothing removed A’s token in time: £20 is served until the late delete', 'Old £20 until the late delete'],
    alt: 'The fill token with a delete that arrives late. Server A reserves, reads £20 and pauses. The price change commits £22 at 60 ms, but its delete has not arrived. Servers B and C find A’s token, read the database for their own callers and save nothing; C reads £22. At 150 ms A’s save is accepted, because nothing has revoked its token, and the old £20 is served until the delete arrives at 165 ms and removes it.',
  },
};
const lateSpec = v => ({ span: [0, 200], lanes: lateLanes, ticks: [0, 50, 100, 150, 200], tick: ms, ...late[v] });
const lateDraws = Object.fromEntries(Object.keys(late).map(v => [v, laneDraw(lateSpec(v))]));

export const lateSave = makeScene({
  title: 'The late save, in slow motion',
  duration: 10000,
  defaultVariant: 'plain',
  draw: (t, v, small) => lateDraws.plain(t, small),
  alt: late.plain.alt,
  textAlternative: late.plain.alt,
  caption: 'The mug’s card has just expired. Server A reads £20 before the price change and saves it after the delete, over Server C’s correct £22 card. Teal marks a card that matches the database, and coral one that doesn’t.',
});

export const replay = makeScene({
  title: 'The late save with a fill token',
  duration: 10000,
  defaultVariant: 'token',
  actions: [{ value: 'plain', label: 'Plain save' }, { value: 'token', label: 'Fill token' }, { value: 'late-delete', label: 'Delete arrives late' }],
  draw: (t, v, small) => (lateDraws[v] ?? lateDraws.token)(t, small),
  alt: late.token.alt,
  altFor: v => (late[v] ?? late.token).alt,
  textAlternative: `Plain save: ${late.plain.alt} Fill token: ${late.token.alt} Delete arrives late: ${late['late-delete'].alt}`,
  caption: 'The same schedule with a fill token. The delete removes A’s token, so A’s late £20 is refused. If the delete arrives after A publishes, the token is still there when A saves, and £20 is served until the delete comes.',
});

// ---- Look-alikes that pass a fill-and-read-back test -------------------------------
const base4 = [
  { id: 'change', name: 'Price change' },
  { id: 'db', name: 'Database' },
  { id: 'cache', name: 'Cache' },
  { id: 'a', name: 'Server A' },
];
const dbAt = (c, d, delLabel = 'delete', phoneDel = 'delete') => [
  { kind: 'bar', lane: 'db', from: 0, to: c, colour: '--db', opacity: 0.45, label: '£20' },
  { kind: 'bar', lane: 'db', from: c, to: 10, colour: '--db', label: '£22', dx: 22, phoneDx: 18 },
  { kind: 'chip', lane: 'change', at: c, label: 'commit £22', colour: UPD, anchor: 'end', dx: -3 },
  { kind: 'link', at: c, from: 'change', to: 'db', colour: UPD },
  { kind: 'chip', lane: 'change', at: d, label: delLabel, phone: phoneDel, colour: UPD, anchor: 'start', dx: 3 },
  { kind: 'link', at: d, from: 'change', to: 'cache', colour: UPD, dash: '3 4' },
];
const alikes = {
  check: {
    lanes: [...base4, { id: 'b', name: 'Server B' }],
    items: [
      ...dbAt(6.0, 6.3),
      { kind: 'chip', lane: 'a', at: 0.2, label: 'reserves', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 1.9, label: 'reads £20', phone: '£20', phoneDx: 32, colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 3.7, label: 'GET: still mine', phone: 'checks', phoneDx: 12, colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 8.6, label: 'SET XX £20', phone: 'SET XX', colour: A },
      { kind: 'chip', lane: 'b', at: 6.6, label: 'reserves, reads £22', phone: 'reads £22', colour: B, anchor: 'start' },
      { kind: 'chip', lane: 'b', at: 9.9, label: 'refused', colour: OLD, anchor: 'end', place: 'above' },
      { kind: 'bar', lane: 'cache', from: 0.2, to: 6.3, colour: A, ghost: true, label: 'filling A' },
      { kind: 'bar', lane: 'cache', from: 6.6, to: 8.6, colour: B, ghost: true, label: 'filling B', phone: 'B’s' },
      { kind: 'bar', lane: 'cache', from: 8.6, to: 10, colour: OLD, label: '£20', open: true },
    ],
    outcome: ['Checked, then written: the delete fell between them. £20 cached', 'Check, then write: £20 cached'],
    alt: 'Server A reserves the key, reads £20, then checks with GET that its token is still there. The price commits £22 and the delete removes the token. Server B reserves the empty key and reads £22. Server A then writes £20 with SET XX, which only requires that some value exists, so it replaces B’s token. B’s publish is refused, and £20 is cached.',
  },
  after: {
    lanes: base4,
    items: [
      ...dbAt(2.8, 3.1, 'delete: nothing there', 'delete'),
      { kind: 'chip', lane: 'a', at: 0.2, label: 'misses, reads £20', phone: 'reads £20', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 5.4, label: 'reserves', colour: A },
      { kind: 'chip', lane: 'a', at: 8.4, label: 'publishes £20', phone: 'saves £20', colour: A },
      { kind: 'bar', lane: 'cache', from: 5.4, to: 8.4, colour: A, ghost: true, label: 'filling A' },
      { kind: 'bar', lane: 'cache', from: 8.4, to: 10, colour: OLD, label: '£20', open: true },
    ],
    outcome: ['A fresh token for an old read: £20 cached', 'Late token: £20 cached'],
    alt: 'Server A misses and reads £20 first. The price commits £22 and the delete finds nothing to remove. Only then does A reserve the key, which succeeds because it is empty, and its publish matches its own new token, so £20 is cached.',
  },
  watch: {
    lanes: base4,
    items: [
      ...dbAt(4.0, 4.3, 'delete: nothing there', 'delete'),
      { kind: 'chip', lane: 'a', at: 0.2, label: 'WATCH the key', phone: 'WATCH', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 2.75, label: 'reads £20', phone: '£20', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 8.2, label: 'EXEC: saves £20', phone: 'EXEC', colour: A },
      { kind: 'bar', lane: 'cache', from: 8.2, to: 10, colour: OLD, label: '£20', open: true },
    ],
    outcome: ['Deleting an empty key changes nothing: EXEC runs, £20 cached', 'EXEC runs: £20 cached'],
    alt: 'Server A watches the card’s key while it is empty, then reads £20. The price commits £22 and the delete finds nothing to remove, so the watched key has not changed. A’s transaction runs and saves £20.',
  },
  lock: {
    lanes: [base4[0], base4[1], base4[2], { id: 'lock', name: 'Lock key' }, base4[3]],
    items: [
      ...dbAt(4.0, 4.3),
      { kind: 'chip', lane: 'a', at: 0.2, label: 'takes the lock', phone: 'locks', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 2.8, label: 'reads £20', phone: '£20', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 8.2, label: 'lock is mine: saves £20', phone: 'saves £20', colour: A },
      { kind: 'bar', lane: 'lock', from: 0.2, to: 9, colour: A, ghost: true, label: 'held by A' },
      { kind: 'bar', lane: 'cache', from: 8.2, to: 10, colour: OLD, label: '£20', open: true },
    ],
    outcome: ['The delete never touched the lock: £20 cached', 'Lock untouched: £20 cached'],
    alt: 'Server A takes a lock in a separate key, then reads £20. The price commits £22 and the delete removes the card’s key, which is empty, and leaves the lock alone. A’s save checks the lock, finds it still its own, and saves £20.',
  },
};
const alikeDraws = Object.fromEntries(Object.entries(alikes).map(([v, s]) => [v, laneDraw({ span: [0, 10], outcome: s.outcome, lanes: s.lanes, items: s.items })]));
export const lookalikes = makeScene({
  title: 'Guards that look right',
  duration: 10000,
  defaultVariant: 'check',
  actions: [{ value: 'check', label: 'Check, then write' }, { value: 'after', label: 'Reserve after reading' }, { value: 'watch', label: 'WATCH' }, { value: 'lock', label: 'A separate lock' }],
  draw: (t, v, small) => (alikeDraws[v] ?? alikeDraws.check)(t, small),
  alt: alikes.check.alt,
  altFor: v => (alikes[v] ?? alikes.check).alt,
  textAlternative: Object.entries({ 'Check, then write': 'check', 'Reserve after reading': 'after', WATCH: 'watch', 'A separate lock': 'lock' }).map(([k, v]) => `${k}: ${alikes[v].alt}`).join(' '),
  caption: 'Four guards that pass a test which fills the card and reads it back, since in that test nothing happens between the read and the save. Each one lets £20 back in when a delete lands in between.',
});

// ---- How long a fill token lives -----------------------------------------------------
// Milliseconds after Server A reserves. The token lives 200 ms; a fill's database read is
// cut off at 50 ms; requests arrive every 4 ms (250 a second).
const life = {
  slow: {
    lanes: [{ id: 'db', name: 'Database' }, { id: 'cache', name: 'Cache' }, { id: 'a', name: 'Server A' }, { id: 'b', name: 'Server B' }],
    items: [
      { kind: 'chip', lane: 'db', at: 2, label: 'A’s read', colour: '--db', anchor: 'start' },
      { kind: 'chip', lane: 'db', at: 205, label: 'B’s read', colour: '--db', anchor: 'start' },
      { kind: 'bar', lane: 'cache', from: 0, to: 200, colour: A, ghost: true, label: 'filling A, 200 ms' },
      { kind: 'bar', lane: 'cache', from: 226, to: 300, colour: GOOD, label: '£20', open: true },
      { kind: 'bar', lane: 'a', from: 0, to: 250, colour: A, opacity: 0.3 },
      { kind: 'chip', lane: 'a', at: 2, label: 'reserves, reads', phone: 'reserves', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 120, label: 'paused', colour: '--muted' },
      { kind: 'chip', lane: 'a', at: 250, label: 'refused', colour: OLD },
      { kind: 'bar', lane: 'b', from: 200, to: 226, colour: B, opacity: 0.3 },
      { kind: 'chip', lane: 'b', at: 200, label: 'reserves, saves', phone: 'saves', colour: B, anchor: 'start', dx: 3 },
    ],
    outcome: ['The card is built twice, and A’s work is thrown away', 'Built twice, A’s work wasted'],
    alt: 'Server A reserves the mug’s key for 200 milliseconds and reads the database, then pauses for 250 milliseconds. The token expires at 200 milliseconds. Server B then reserves, reads the database again and saves the card. At 250 milliseconds A’s save is refused. The cache holds a correct card, but it was built twice.',
  },
  crash: {
    lanes: [{ id: 'db', name: 'Database' }, { id: 'cache', name: 'Cache' }, { id: 'a', name: 'Server A' }, { id: 'others', name: 'Other requests' }],
    items: [
      { kind: 'bar', lane: 'db', from: 1, to: 200, colour: '--db', opacity: 0.45, label: 'about 50 reads', dx: 60, phoneDx: 40 },
      { kind: 'bar', lane: 'cache', from: 0, to: 200, colour: A, ghost: true, label: 'filling A, 200 ms' },
      { kind: 'bar', lane: 'cache', from: 222, to: 300, colour: GOOD, label: '£20', open: true },
      { kind: 'chip', lane: 'a', at: 2, label: 'reserves', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 130, label: 'crashes', colour: OLD },
      { kind: 'bar', lane: 'others', from: 1, to: 200, colour: B, opacity: 0.3 },
      { kind: 'chip', lane: 'others', at: 100, label: 'miss, read, no save', phone: 'miss, no save', colour: B },
      { kind: 'chip', lane: 'others', at: 202, label: 'reserves, saves', phone: 'saves', colour: B, anchor: 'start' },
    ],
    outcome: ['A crashed holder: 200 ms of misses, about 50 database reads', 'Crashed holder: about 50 reads'],
    alt: 'Server A reserves the mug’s key and crashes. Its token stays for 200 milliseconds, and every request in that time, about 50 at 250 a second, misses, reads the database and cannot save. When the token expires, the next request reserves and saves the card.',
  },
  release: {
    lanes: [{ id: 'db', name: 'Database' }, { id: 'cache', name: 'Cache' }, { id: 'a', name: 'Server A' }, { id: 'b', name: 'Server B' }],
    items: [
      { kind: 'chip', lane: 'db', at: 2, label: 'read 1 fails', phone: 'fails', colour: OLD, anchor: 'start' },
      { kind: 'chip', lane: 'db', at: 56, label: 'read 2', colour: '--db', anchor: 'start' },
      { kind: 'bar', lane: 'cache', from: 0, to: 52, colour: A, ghost: true, label: 'filling A' },
      { kind: 'bar', lane: 'cache', from: 56, to: 76, colour: B, ghost: true, label: 'filling B', phone: 'B' },
      { kind: 'bar', lane: 'cache', from: 77, to: 160, colour: GOOD, label: '£20', dx: 125, phoneDx: 0, open: true },
      { kind: 'bar', lane: 'a', from: 0, to: 52, colour: A, opacity: 0.3 },
      { kind: 'chip', lane: 'a', at: 2, label: 'reserves, reads', phone: 'reserves', colour: A, anchor: 'start' },
      { kind: 'chip', lane: 'a', at: 52, label: 'releases', colour: A, anchor: 'start', dx: 3 },
      { kind: 'chip', lane: 'b', at: 56, label: 'reserves at once, saves', phone: 'saves', colour: B, anchor: 'start' },
    ],
    span: [0, 160], ticks: [0, 50, 100, 150],
    outcome: ['A failed fill gives its token back: the next request fills at once', 'Released: filled at once'],
    alt: 'Server A reserves the mug’s key and reads the database, but the read fails at its 50 millisecond limit. A deletes its own token straight away. Server B, the next request, finds the key empty, reserves, reads the database and saves the card at about 76 milliseconds, instead of waiting out A’s 200 millisecond token.',
  },
};
const lifeDraws = Object.fromEntries(Object.entries(life).map(([v, s]) => [v, laneDraw({ span: s.span ?? [0, 300], ticks: s.ticks ?? [0, 100, 200, 300], tick: ms, outcome: s.outcome, lanes: s.lanes, items: s.items })]));
export const lifetime = makeScene({
  title: 'How long a fill token lives',
  duration: 10000,
  defaultVariant: 'slow',
  actions: [{ value: 'slow', label: 'A slow fill' }, { value: 'crash', label: 'A crashed server' }, { value: 'release', label: 'A failed fill' }],
  draw: (t, v, small) => (lifeDraws[v] ?? lifeDraws.slow)(t, small),
  alt: life.slow.alt,
  altFor: v => (life[v] ?? life.slow).alt,
  textAlternative: `A slow fill: ${life.slow.alt} A crashed server: ${life.crash.alt} A failed fill: ${life.release.alt}`,
  caption: 'What a token’s lifetime costs. A fill slower than the lifetime loses its token, and the card is built twice. A crashed server’s token makes every request miss until it expires. A fill that fails gives its token back, so the next request can fill straight away.',
});

// ---- Comparing source revisions ------------------------------------------------------
const revLanes = [
  { id: 'change', name: 'Price change' },
  { id: 'marker', name: 'Newest revision' },
  { id: 'cache', name: 'Cache' },
  { id: 'a', name: 'Server A' },
];
const revCommon = [
  { kind: 'chip', lane: 'change', at: 2.6, label: 'commit rev 2', colour: UPD, anchor: 'end', dx: -3 },
  { kind: 'chip', lane: 'change', at: 2.9, label: 'invalidate 2', colour: UPD, anchor: 'start', dx: 3 },
  { kind: 'link', at: 2.9, from: 'change', to: 'marker', colour: UPD, dash: '3 4' },
  { kind: 'chip', lane: 'a', at: 0.2, label: 'reads £20, rev 1', colour: A, anchor: 'start' },
  { kind: 'bar', lane: 'a', from: 0.2, to: 8.2, colour: A, opacity: 0.3 },
];
const revs = {
  remembered: {
    lanes: revLanes,
    items: [
      ...revCommon,
      { kind: 'bar', lane: 'marker', from: 2.9, to: 10, colour: UPD, label: '2', dx: 8 },
      { kind: 'chip', lane: 'change', at: 6.0, label: 'invalidate 1, late', phone: 'invalidate 1', colour: UPD, anchor: 'start', dx: 3, phoneDx: 34 },
      { kind: 'link', at: 6.0, from: 'change', to: 'marker', colour: UPD, dash: '3 4', },
      { kind: 'chip', lane: 'marker', at: 6.0, label: 'stays 2', colour: UPD, anchor: 'start', dx: 8, phoneDx: 38 },
      { kind: 'chip', lane: 'a', at: 8.4, label: 'rev 1 < 2: refused', phone: 'refused', colour: OLD },
    ],
    outcome: ['Revision 1 is older than the 2 already heard: refused', 'Rev 1 < 2: refused'],
    alt: 'Server A reads the mug at £20, revision 1. Revision 2 commits, and its invalidation records 2 as the newest revision heard and deletes the card. A delayed invalidation for revision 1 arrives later and leaves the record at 2. When A tries to save its revision 1 card, 1 is less than 2, so the save is refused.',
  },
  lost: {
    lanes: revLanes,
    items: [
      ...revCommon,
      { kind: 'bar', lane: 'marker', from: 2.9, to: 5.6, colour: UPD, label: '2', dx: 8 },
      { kind: 'chip', lane: 'marker', at: 5.6, label: 'expired', colour: OLD, anchor: 'start', dx: 2 },
      { kind: 'chip', lane: 'a', at: 8.2, label: 'nothing heard: saves £20', phone: 'saves £20', colour: A },
      { kind: 'bar', lane: 'cache', from: 8.2, to: 10, colour: OLD, label: '£20', open: true },
    ],
    outcome: ['A missing record read as “nothing heard”: £20 saved', 'Missing as “nothing heard”: £20 saved'],
    alt: 'Server A reads £20, revision 1. Revision 2 commits and its invalidation records 2. Then the record of revision 2 expires. When A tries to save, the script finds no record, treats that as nothing heard, and saves the revision 1 card.',
  },
  restart: {
    lanes: [revLanes[0], { id: 'run', name: 'Redis', phone: 'Redis server' }, revLanes[1], revLanes[2], revLanes[3], { id: 'b', name: 'Server B' }],
    items: [
      ...revCommon.filter(i => i.lane !== 'a'),
      { kind: 'chip', lane: 'a', at: 0.2, label: 'notes 7f3a, reads rev 1', phone: 'notes 7f3a, rev 1', colour: A, anchor: 'start' },
      { kind: 'bar', lane: 'a', from: 0.2, to: 8.0, colour: A, opacity: 0.3 },
      { kind: 'bar', lane: 'run', from: 0, to: 5.0, colour: '--muted', opacity: 0.5, label: 'run 7f3a' },
      { kind: 'chip', lane: 'run', at: 5.1, label: 'restarts empty', phone: 'restarts', colour: OLD },
      { kind: 'bar', lane: 'run', from: 6.3, to: 10, colour: '--muted', opacity: 0.5, label: 'run c21e' },
      { kind: 'bar', lane: 'marker', from: 2.9, to: 5.0, colour: UPD, label: '2', dx: 8 },
      { kind: 'chip', lane: 'a', at: 8.0, label: 'run changed: refused', phone: 'refused', colour: OLD },
      { kind: 'chip', lane: 'b', at: 6.5, label: 'notes c21e, reads rev 2', phone: 'c21e, rev 2', colour: B, anchor: 'start' },
      { kind: 'chip', lane: 'b', at: 9.3, label: 'saves £22', colour: B, place: 'above' },
      { kind: 'bar', lane: 'cache', from: 9.3, to: 10, colour: GOOD, label: '£22', dx: -40, open: true },
    ],
    outcome: ['A began before the restart: refused. B began after it: saved', 'Before the restart: refused · after: saved'],
    alt: 'Server A notes the Redis server’s run ID, 7f3a, and reads revision 1. Revision 2 commits and is recorded. Redis then restarts empty, losing the record, and comes back with a new run ID, c21e. A’s save is refused because the run ID has changed. Server B began after the restart, noted c21e and read revision 2, so its save is accepted.',
  },
};
const revDraws = Object.fromEntries(Object.entries(revs).map(([v, s]) => [v, laneDraw({ span: [0, 10], phoneNames: 'end', outcome: s.outcome, lanes: s.lanes, items: s.items })]));
export const revisions = makeScene({
  title: 'Remembering the newest revision',
  duration: 10000,
  defaultVariant: 'remembered',
  actions: [{ value: 'remembered', label: 'Revision remembered' }, { value: 'lost', label: 'Record lost' }, { value: 'restart', label: 'Redis restarts' }],
  draw: (t, v, small) => (revDraws[v] ?? revDraws.remembered)(t, small),
  alt: revs.remembered.alt,
  altFor: v => (revs[v] ?? revs.remembered).alt,
  textAlternative: `Revision remembered: ${revs.remembered.alt} Record lost: ${revs.lost.alt} Redis restarts: ${revs.restart.alt}`,
  caption: 'The cache keeps the newest revision it has heard of and refuses older cards. If the record is lost, the script reads it as “nothing heard” and saves £20, unless a changed run ID shows that Redis restarted after the fill began.',
});

// ---- xmin against a revision column ------------------------------------------------------
const pg = {
  lanes: [
    { id: 't2', name: 'Transaction T2' },
    { id: 't1', name: 'Transaction T1' },
    { id: 'xmin', name: 'Mug row: xmin' },
    { id: 'rev', name: 'Mug row: revision' },
  ],
  items: [
    { kind: 'chip', lane: 't2', at: 0.2, label: 'writes spoon: xid 739', phone: 'xid 739', colour: B, anchor: 'start' },
    { kind: 'chip', lane: 't1', at: 2.0, label: 'xid 740: mug to £22', phone: 'xid 740', colour: A, anchor: 'start' },
    { kind: 'bar', lane: 't2', from: 4.4, to: 6.0, colour: '--muted', opacity: 0.4 },
    { kind: 'chip', lane: 't2', at: 4.4, label: 'renames mug: waits', phone: 'waits', colour: B, anchor: 'start' },
    { kind: 'chip', lane: 't1', at: 6.0, label: 'commits', colour: A },
    { kind: 'link', at: 6.0, from: 't1', to: 'xmin', colour: A },
    { kind: 'chip', lane: 't2', at: 8.2, label: 'commits', colour: B },
    { kind: 'link', at: 8.2, from: 't2', to: 'xmin', colour: B },
    { kind: 'bar', lane: 'xmin', from: 0, to: 6.0, colour: '--muted', opacity: 0.5, label: '738' },
    { kind: 'bar', lane: 'xmin', from: 6.0, to: 8.2, colour: A, opacity: 0.6, label: '740', dx: 4 },
    { kind: 'bar', lane: 'xmin', from: 8.2, to: 10, colour: OLD, label: '739: lower', phone: '739', dx: 4 },
    { kind: 'bar', lane: 'rev', from: 0, to: 6.0, colour: '--muted', opacity: 0.5, label: '1' },
    { kind: 'bar', lane: 'rev', from: 6.0, to: 8.2, colour: GOOD, opacity: 0.6, label: '2', dx: 4 },
    { kind: 'bar', lane: 'rev', from: 8.2, to: 10, colour: GOOD, label: '3: higher', phone: '3', dx: 4 },
  ],
  outcome: ['In commit order, xmin went 740, then 739; the revision went 2, then 3', 'xmin 740 → 739 · revision 2 → 3'],
  alt: 'Transaction T2 begins first, writes the spoon and is given transaction ID 739. T1 is then given 740 and changes the mug to £22. T2 tries to rename the mug and waits, because T1 holds the mug’s row lock. T1 commits, so the mug row’s xmin becomes 740 and its revision 2. T2’s rename then goes ahead and commits: the row’s xmin becomes 739, lower than before, while its revision becomes 3.',
};
const pgDraw = laneDraw({ span: [0, 10], ...pg });
export const xmin = makeScene({
  title: 'Transaction IDs are not commit order',
  duration: 10000,
  defaultVariant: 'story',
  draw: (t, v, small) => pgDraw(t, small),
  alt: pg.alt,
  textAlternative: pg.alt,
  caption: 'Two edits to the mug on PostgreSQL 16. The row’s xmin went down between the first commit and the second, while a revision column bumped by each update went up.',
});
