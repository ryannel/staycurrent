// Flow figure for Caching with Redis: one request through the read path (path).
// Clocks choreograph an explanation; the millisecond labels are the article's round numbers.
import { app, cache, chip, curve, database, makeScene, path, pulse, server, svg, text, travel, travelDisc, disc } from '../bounce/ink.mjs';

// Requests and cache calls are blue; red (--miss) is kept for timeouts, cut-offs,
// refusals and the stale value.
const REQ = '--c1', GOOD = '--cache', STALE = '--miss', DB = '--db', MUTED = '--muted';
const outcome = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';

// ---- One request through the read path ------------------------------------------
const PD = 11;
function drawPath(t, variant, small) {
  const now = t * PD;
  const W = small ? 440 : 760, H = small ? 560 : 440;
  const A = small ? [70, 110] : [90, 210], S = small ? [250, 110] : [270, 210];
  const C = small ? [110, 350] : [560, 100], D = small ? [330, 350] : [560, 320];
  const hit = variant === 'hit', miss = variant === 'miss', stall = variant === 'stall';
  let lines = curve(A, S, small ? -20 : -20) + curve(S, C, small ? 20 : -30) + curve(S, D, small ? -20 : 30);
  let marks = app(...A, 'Browser') + server(...S, 'Server');
  const SL = small ? [S[0], S[1] + 80] : S;   // on a phone, chips leave below the label
  // What the cache holds, drawn inside the ring.
  const reserved = miss && now >= 4.3, saved = miss && now >= 8.1;
  marks += cache(...C, { filled: hit || saved, label: stall ? 'Cache, stalled' : 'Cache' });
  if (hit || saved) marks += chip(...C, '£20', GOOD, { size: 17 });
  else if (reserved) marks += chip(...C, 'filling', MUTED, { size: 15, dash: '3 4' });
  else marks += text(C[0], C[1] + 6, stall ? '' : 'empty', { size: 15, colour: MUTED });
  if (saved) marks += pulse(now, 8.1, ...C, GOOD, 37);
  marks += database(...D, 'Database', '', miss ? now >= 4.4 && now < 6.4 : stall ? now >= 4.6 && now < 6.2 : false);
  // The request arrives.
  marks += travel(now, 0.4, 1.4, A, S, 'mug', REQ, { bend: -20 });
  marks += travel(now, 1.6, 2.6, SL, C, 'GET', REQ, { bend: small ? 20 : -30 });
  const back = (start, label, colour) => travel(now, start, start + 1, C, SL, label, colour, { bend: small ? 20 : -30 });
  const reply = (start, label) => travel(now, start, start + 1, S, A, label, GOOD, { bend: -20 });
  let clock = '';
  if (hit) {
    marks += back(2.8, '£20', GOOD) + reply(4.0, '£20');
    if (now >= 5.0) clock = '0.4 ms';
  } else if (miss) {
    marks += back(2.6, 'nil', MUTED);
    marks += travel(now, 3.6, 4.3, SL, C, 'reserve', REQ, { bend: small ? 20 : -30 });
    marks += travel(now, 4.4, 5.4, SL, D, 'read mug', REQ, { bend: small ? -20 : 30 });
    marks += travel(now, 6.0, 7.0, D, SL, '£20', DB, { bend: small ? -20 : 30 });
    marks += travel(now, 7.1, 8.1, SL, C, 'save £20', REQ, { bend: small ? 20 : -30 });
    marks += reply(8.3, '£20');
    if (now >= 9.3) clock = '21.2 ms';
  } else {
    if (now >= 2.6 && now < 4.4) {
      const waited = Math.min(10, Math.round((now - 2.6) / 1.6 * 10));
      marks += text(C[0], C[1] - 56, `no reply: ${waited} ms`, { size: 16, colour: STALE });
    }
    if (now >= 4.4) marks += text(C[0], C[1] - 56, 'gave up at 10 ms', { size: 16, colour: STALE });
    marks += travel(now, 4.6, 5.6, SL, D, 'read mug', REQ, { bend: small ? -20 : 30 });
    marks += travel(now, 5.8, 6.8, D, SL, '£20', DB, { bend: small ? -20 : 30 });
    marks += reply(7.0, '£20');
    if (now >= 8.0) { clock = '30 ms'; marks += text(C[0], C[1] + 6, 'nothing saved', { size: 16, colour: MUTED }); }
  }
  if (clock) marks += chip(A[0], A[1] + (small ? 92 : 92), clock, GOOD, { size: 17 }) + pulse(now, hit ? 5.0 : miss ? 9.3 : 8.0, A[0], A[1] + 92, GOOD, 14);
  const outcomes = {
    hit: ['A hit: one GET, and the card in 0.4 ms', 'A hit: 0.4 ms'],
    miss: ['A miss: GET, reserve, read, save, about 21 ms', 'A miss: about 21 ms'],
    stall: ['Cache stalled: 10 ms lost, the card from the database', 'Stalled: card from the database'],
  };
  return svg(lines + marks + outcome(now, 9.8, W, H, outcomes[variant] ?? outcomes.hit, small), small, W, H);
}
const pathAlts = {
  hit: 'A request for the mug reaches a server, which sends GET to the cache. The cache holds the £20 card and sends it back, and the server replies to the browser. The whole lookup takes 0.4 milliseconds and the database is not asked.',
  miss: 'A request for the mug reaches a server. GET finds nothing, so the server reserves the key with its fill token, reads the mug from the database, saves the £20 card in the cache in place of the token, and replies. It takes about 21 milliseconds.',
  stall: 'A request for the mug reaches a server, which sends GET to a cache that has stopped answering. After 10 milliseconds the server gives up, reads the mug from the database and replies with the £20 card at about 30 milliseconds. It does not try to save the card.',
};
export const requestPath = makeScene({
  title: 'One request for the mug',
  duration: PD * 1000,
  defaultVariant: 'miss',
  actions: [{ value: 'miss', label: 'Miss' }, { value: 'hit', label: 'Hit' }, { value: 'stall', label: 'Cache stalled' }],
  draw: drawPath,
  alt: pathAlts.miss,
  altFor: v => pathAlts[v] ?? pathAlts.miss,
  textAlternative: `Miss: ${pathAlts.miss} Hit: ${pathAlts.hit} Cache stalled: ${pathAlts.stall}`,
  caption: 'The mug’s request takes one of three paths through the read path. The times are round numbers: a 0.4 ms lookup, a 20 ms build and a 10 ms limit on waiting for the cache.',
});
