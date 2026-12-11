// The bowl's requests over two minutes, through one shared cache and through a copy in
// each of twenty servers. Twelve requests, about one every 10 s (the bowl's rate in
// model.mjs): the shared copy is reused (9 hits in 12, the bowl's 75%), while the load
// balancer scatters the same requests across servers and nearly every server's copy
// expires unused. The request times and servers are a hand-drawn illustration of the
// model's rates, not a replay.
import { axis, bar, disc, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';

const D = 12;
const SPAN = 120; // seconds of the bowl's traffic shown
const LIFE = 30;
const SERVERS = 20;
// [second, server]. Server 9 happens to be asked twice within 30 s, the one local hit.
const requests = [[3, 7], [11, 14], [19, 2], [27, 18], [38, 11], [45, 5], [52, 9], [66, 9], [74, 3], [85, 12], [93, 7], [101, 16]];

// Each request's outcome when copies are kept in one place (shared) or per server.
function outcomes(perServer) {
  const until = new Map();
  return requests.map(([at, srv]) => {
    const slot = perServer ? srv : 0;
    const hit = (until.get(slot) ?? -1) > at;
    if (!hit) until.set(slot, at + LIFE);
    return { at, srv, slot, hit };
  });
}
const shared = outcomes(false), local = outcomes(true);
// A copy is "used" if some later request hit it.
const copies = list => list.filter(q => !q.hit).map(q => ({ ...q, end: Math.min(SPAN, q.at + LIFE), used: list.some(h => h.hit && h.slot === q.slot && h.at > q.at && h.at < q.at + LIFE) }));
const sharedCopies = copies(shared), localCopies = copies(local);
const tally = list => { const h = list.filter(q => q.hit).length, m = list.length - h; return `${m} ${m === 1 ? 'miss' : 'misses'} · ${h} ${h === 1 ? 'hit' : 'hits'}`; };

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760;
  const X0 = small ? 60 : 70, X1 = small ? 416 : 730;
  const x = sec => X0 + (X1 - X0) * sec / SPAN;
  // The playhead sweeps the two minutes between 0.5 s and 10 s of the figure's clock.
  const clock = Math.min(SPAN, Math.max(0, (now - 0.5) / 9.5 * SPAN));
  let s = '';
  const titleSize = small ? 18 : 19;
  // One shared cache: a single row.
  const sy = 70;
  s += text(small ? 24 : 30, 28, 'One shared cache', { size: titleSize, weight: 600, anchor: 'start' });
  s += path(`M${X0} ${sy}H${X1}`, { colour: '--line', width: 1, opacity: 0.6 });
  // A copy in each server: twenty thin rows.
  const ly = 150, rowH = 13;
  s += text(small ? 24 : 30, ly - 22, 'A copy in each of 20 servers', { size: titleSize, weight: 600, anchor: 'start' });
  if (!small) s += text(X1, ly - 22, 'one row per server', { size: 16, colour: '--muted', anchor: 'end' });
  const rowY = srv => ly + (srv - 1) * rowH;
  for (let i = 1; i <= SERVERS; i++) {
    s += path(`M${X0} ${rowY(i)}H${X1}`, { colour: '--line', width: 0.8, opacity: 0.35 });
  }
  for (const n of [1, 10, 20]) s += text(X0 - 10, rowY(n) + 5, String(n), { size: 14, colour: '--muted', anchor: 'end' });
  const ay = rowY(SERVERS) + (small ? 22 : 24);
  s += axis(X0, X1, ay, [0, 30, 60, 90, 120], x, v => (v === 0 ? '0 s' : v % 60 ? `${v} s` : `${v / 60} min`), { size: 16 });

  // Copies: a bar from the miss that saved it, growing with the playhead, for 30 s.
  // Once a copy has expired without a single hit it fades: it was saved for nothing.
  const drawCopy = (c, y) => {
    if (clock < c.at) return '';
    const shownEnd = Math.min(c.end, clock);
    const expired = clock >= c.end;
    const faded = expired && !c.used ? 0.35 : 1;
    return bar(x(c.at), x(shownEnd), y, '--cache', small ? 5 : 6, faded);
  };
  for (const c of sharedCopies) s += drawCopy(c, sy);
  for (const c of localCopies) s += drawCopy(c, rowY(c.srv));
  // Requests: a disc where each lands, coral for a miss and teal for a hit.
  const r = small ? 4.6 : 5;
  const drawReq = (q, y) => {
    if (clock < q.at) return '';
    const startClock = 0.5 + q.at / SPAN * 9.5;
    return disc(x(q.at), y, q.hit ? '--cache' : '--miss', r) + pulse(now, startClock, x(q.at), y, q.hit ? '--cache' : '--miss', r, 0.5);
  };
  for (const q of shared) s += drawReq(q, sy);
  for (const q of local) s += drawReq(q, rowY(q.srv));
  // The playhead.
  if (clock > 0 && clock < SPAN) s += path(`M${x(clock)} ${sy - 18}V${ay}`, { colour: '--muted', width: 1, dash: '3 4' });

  // Tallies as the requests arrive, and the lesson once the two minutes are through.
  const count = (list) => list.filter(q => q.at <= clock);
  const ty = ay + (small ? 62 : 64);
  const shownShared = count(shared), shownLocal = count(local);
  if (shownShared.length) {
    s += text(small ? 24 : 30, ty, `Shared: ${tally(shownShared)}`, { size: small ? 18 : 19, weight: 600, anchor: 'start' });
    s += text(small ? 24 : 30, ty + 28, `In each server: ${tally(shownLocal)}`, { size: small ? 18 : 19, weight: 600, anchor: 'start' });
  }
  const p = ease(phase(now, 10.2, 11.2));
  if (p > 0) {
    const lines = small ? ['The same twelve requests. Each server sees', 'the bowl so rarely that its copy expires', 'before anyone asks that server again.']
      : ['The same twelve requests. Each server sees the bowl so rarely', 'that its copy expires before anyone asks that server again.'];
    lines.forEach((line, i) => { s += text(small ? 24 : 30, ty + 66 + i * 24, line, { size: 16, colour: '--muted', anchor: 'start', opacity: p }); });
  }
  // Key.
  const ky = ty + (small ? 66 + 3 * 24 + 22 : 66 + 2 * 24 + 22);
  let kx = small ? 24 : 30;
  s += disc(kx + 5, ky - 5, '--miss', r) + text(kx + 16, ky, 'miss', { size: 15, colour: '--muted', anchor: 'start' });
  kx += 68;
  s += disc(kx + 5, ky - 5, '--cache', r) + text(kx + 16, ky, 'hit', { size: 15, colour: '--muted', anchor: 'start' });
  kx += 58;
  s += bar(kx, kx + 24, ky - 5, '--cache', 6) + text(kx + 32, ky, 'a copy’s 30 s', { size: 15, colour: '--muted', anchor: 'start' });
  kx += small ? 130 : 150;
  if (!small) s += bar(kx, kx + 24, ky - 5, '--cache', 6, 0.35) + text(kx + 32, ky, 'expired unused', { size: 15, colour: '--muted', anchor: 'start' });
  else s += bar(24, 48, ky + 21, '--cache', 6, 0.35) + text(56, ky + 26, 'expired unused', { size: 15, colour: '--muted', anchor: 'start' });
  return svg(s, small, W, ky + (small ? 40 : 16));
}

export const spread = makeScene({
  title: 'The bowl, spread across twenty servers',
  duration: D * 1000,
  draw,
  alt: `Two minutes of requests for the bowl, about one every 10 seconds. Through one shared cache: ${tally(shared)}, because each copy lives 30 seconds and the next request usually arrives within it. Through a copy in each of twenty servers, the same requests land on different servers: ${tally(local)}, because almost every server’s copy expires before that server is asked again.`,
  textAlternative: `Twelve requests for the bowl arrive over two minutes, at 3, 11, 19, 27, 38, 45, 52, 66, 74, 85, 93 and 101 seconds. With one shared cache, the request at 3 s misses and saves a copy for 30 seconds; the next three requests hit it. The request at 38 s misses and saves a new copy, which the next three hit, and the same again from 74 s: ${tally(shared)}. With a copy in each of twenty servers, the load balancer sends the same requests to servers 7, 14, 2, 18, 11, 5, 9, 9, 3, 12, 7 and 16. Each server’s first request for the bowl misses and saves a copy that nobody on that server asks for again before it expires. Only server 9, asked at 52 and 66 seconds, gets a hit. In all, ${tally(local)}.`,
  caption: 'Two minutes of the bowl’s requests, about one every ten seconds, drawn by hand. With one shared copy, most requests hit. Spread across twenty servers, nearly every copy expires before anyone asks that server for the bowl again.',
});
