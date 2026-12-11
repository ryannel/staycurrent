// The same mug, spoon and bowl trace through a local cache in each server and
// through one shared cache. The load balancer alternates A, B; each completed fill
// precedes that key's next request Six misses locally, three shared.
import { app, balancer, cache, chip, chipWidth, curve, database, makeScene, path, pulse, server, svg, text, travel } from './ink.mjs';

const D = 16;
const keys = [{ key: 'mug', colour: '--c0' }, { key: 'spoon', colour: '--c3' }, { key: 'bowl', colour: '--c1' }];
// Requests: product index and target server (0 = A, 1 = B). Two warm requests close the trace.
const trace = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [0, 0], [1, 1]];
const start = i => 0.4 + i * 1.75;
// Legs of one request, in seconds from its start.
const L = { lb: [0, .35], srv: [.35, .7], look: [.7, 1.0], hitBack: [1.0, 1.3], hitLb: [1.3, 1.6], hitApp: [1.6, 1.9],
  back: [1.0, 1.25], toDb: [1.25, 1.65], fromDb: [1.75, 2.15], save: [2.15, 2.45], outLb: [2.45, 2.75], outApp: [2.75, 3.05] };

// Work out each request's outcome in each arrangement, in time order.
function outcomes(shared) {
  const held = [new Set(), new Set()];
  const fills = [];
  return trace.map(([k, target], i) => {
    const slot = shared ? 0 : target, lookAt = start(i) + L.look[1];
    for (const f of fills) if (f.at <= lookAt) held[f.slot].add(f.k);
    const hit = held[slot].has(k);
    if (!hit) fills.push({ slot, k, at: start(i) + L.save[1] });
    return { k, target, slot, hit, i };
  });
}
const local = outcomes(false), shared = outcomes(true);

function panel(now, small, isShared, oy) {
  const list = isShared ? shared : local;
  const pt = (x, y) => [x, y + oy];
  const A = small ? pt(70, 120) : pt(80, 150);
  const LB = small ? pt(70, 290) : pt(215, 150);
  const SA = small ? pt(215, 150) : pt(370, 80), SB = small ? pt(215, 360) : pt(370, 230);
  const CA = isShared ? (small ? pt(280, 255) : pt(520, 155)) : (small ? pt(285, 150) : pt(440, 80));
  const CB = isShared ? CA : (small ? pt(285, 360) : pt(440, 230));
  const DB = small ? pt(378, 255) : pt(670, 155);
  const r = isShared ? (small ? 30 : 34) : 20;
  let s = text(small ? 24 : 30, oy + (small ? 30 : 22), isShared ? (small ? 'One shared cache, over the network' : 'One shared cache') : 'A local cache in each server', { size: small ? 21 : 22, weight: 600, anchor: 'start' });
  // Paths. Source routes bend around the caches and their contents.
  s += curve(A, LB, 0) + curve(LB, SA, small ? 0 : -10) + curve(LB, SB, small ? 0 : 10);
  s += curve(SA, CA, 0) + curve(SB, CB, 0);
  const bendA = small ? (isShared ? -95 : 60) : -150, bendB = small ? (isShared ? 95 : -60) : 150;
  s += curve(SA, DB, bendA) + curve(SB, DB, bendB);
  s += app(...A, 'Customers') + balancer(...LB) + server(...SA, 'Server A') + server(...SB, 'Server B');
  // What each cache holds at this moment.
  const held = [new Set(), new Set()];
  for (const q of list) if (!q.hit && now >= start(q.i) + L.save[1]) held[q.slot].add(q.k);
  const drawCache = (C, slot) => {
    let c = cache(...C, { r, filled: held[slot].size > 0, label: '' });
    const ks = [...held[slot]].sort();
    if (isShared && small) { if (ks.length) c += text(C[0] - r - 10, C[1] + 6, ks.map(k => keys[k].key).join(" "), { size: 17, weight: 600, anchor: "end" }); }
    else if (isShared) {
      // A row of chips, each as wide as its key, centred under the ring.
      const widths = ks.map(k => chipWidth(keys[k].key, 15)), gap = 6;
      let x = C[0] - (small ? 26 : 0) - (widths.reduce((a, w) => a + w, 0) + gap * (ks.length - 1)) / 2;
      ks.forEach((k, j) => { c += chip(x, C[1] + r + (small ? 26 : 30), keys[k].key, keys[k].colour, { size: 15, anchor: 'start' }); x += widths[j] + gap; });
    }
    else if (ks.length) c += small ? ks.map((k, j) => text(C[0] + r + 8, C[1] - 2 + j * 21, keys[k].key, { size: 17, weight: 600, anchor: 'start' })).join('') : text(C[0] + 30, C[1] + 6, ks.map(k => keys[k].key).join(" "), { size: 17, weight: 600, anchor: 'start' });
    return c;
  };
  s += drawCache(CA, 0);
  if (!isShared) s += drawCache(CB, 1);
  if (isShared && !small) {
    s += text(CA[0], CA[1] - r - (small ? 34 : 36), 'Cache', { size: 19 });
    s += text(CA[0], CA[1] - r - (small ? 12 : 12), 'over the network', { size: 16, colour: '--muted' });
  } else if (!isShared) {
    s += text(CA[0], CA[1] - r - 12, 'in process', { size: 16, colour: '--muted' });
    s += text(CB[0], CB[1] - r - 12, 'in process', { size: 16, colour: '--muted' });
  }
  s += database(...DB, 'Database');
  // Moving requests and answers.
  let misses = 0, reads = 0, lookups = 0;
  for (const q of list) {
    const a = now - start(q.i), { key, colour } = keys[q.k];
    const S = q.target ? SB : SA, C = q.target ? CB : CA, bend = q.target ? bendB : bendA;
    if (a < 0) continue;
    if (a >= L.look[1]) lookups++;
    if (a >= L.look[1] && !q.hit) misses++;
    if (a >= L.toDb[1] && !q.hit) reads++;
    s += travel(a, ...L.lb, A, LB, key, colour) + travel(a, ...L.srv, LB, S, key, colour) + travel(a, ...L.look, S, C, key, colour);
    s += pulse(a, L.look[1], ...C, q.hit ? '--cache' : '--miss', r, 0.5);
    // What each lookup costs, shown as it happens: a round trip for the shared cache.
    if (isShared && a >= L.look[0] && a < L.look[1] + 0.5) s += small ? text(C[0] + 6, C[1] - r - 10, '+0.4 ms', { size: 16, weight: 600, colour: '--muted', anchor: 'start' }) : text(C[0] + r + 10, C[1] + 6, '+0.4 ms', { size: 16, weight: 600, colour: '--muted', anchor: 'start' });
    if (q.hit) {
      s += travel(a, ...L.hitBack, C, S, key, '--cache') + travel(a, ...L.hitLb, S, LB, key, colour) + travel(a, ...L.hitApp, LB, A, key, colour);
    } else {
      s += travel(a, ...L.back, C, S, key, colour) + travel(a, ...L.toDb, S, DB, key, colour, { bend });
      s += pulse(a, L.toDb[1], ...DB, '--db', 38, 0.5);
      s += travel(a, ...L.fromDb, DB, S, key, colour, { bend }) + travel(a, ...L.save, S, C, key, '--cache');
      s += travel(a, ...L.outLb, S, LB, key, colour) + travel(a, ...L.outApp, LB, A, key, colour);
    }
  }
  const tally = `${misses} ${misses === 1 ? 'miss' : 'misses'} · ${reads} database ${reads === 1 ? 'read' : 'reads'}`;
  const cost = isShared ? `${lookups} ${lookups === 1 ? 'lookup' : 'lookups'} over the network, 0.4 ms each` : `${lookups} ${lookups === 1 ? 'lookup' : 'lookups'} in memory, no network trip`;
  s += text(small ? 24 : 740, small ? oy + 458 : oy + 290, tally, { size: small ? 20 : 21, weight: 600, anchor: small ? 'start' : 'end' });
  s += text(small ? 24 : 740, small ? oy + 486 : oy + 318, cost, { size: 17, colour: '--muted', anchor: small ? 'start' : 'end' });
  return s;
}

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760, PH = small ? 500 : 330;
  let s = panel(now, small, false, 0);
  s += path(`M24 ${PH + 10}H${W - 24}`, { colour: '--line', width: 1, opacity: 0.6 });
  s += panel(now, small, true, PH + 30);
  return svg(s, small, W, PH * 2 + 40);
}

export const placement = makeScene({
  title: 'Where the copy lives',
  duration: 16000,
  defaultVariant: 'story',
  draw,
  alt: 'Two arrangements receive the same requests for the mug, the spoon and the bowl, sent alternately to Server A and Server B. With a local cache inside each server, each server misses each product once: six misses and six database reads. With one shared cache across a network hop, each product misses once: three misses and three reads. Later requests hit in both.',
  textAlternative: 'The load balancer sends the mug to Server A, then the mug to Server B, then the spoon to A and B, then the bowl to A and B, then two more requests. Each fill finishes before the same product is asked for again. With a cache inside each server process, A’s copy of the mug cannot answer B, so each server fills each product itself: six misses and six database reads, and each server ends up holding its own mug, spoon and bowl. With one shared cache, B finds the copy A saved: three misses and three reads. The final two requests hit in both arrangements. Every one of the eight lookups to the shared cache crosses the network, about 0.4 ms each; a lookup in a server’s own memory makes no network trip and costs around a microsecond or less.',
  caption: 'The same eight requests reach two servers: each product first at A, then at B, then two repeats. A copy in Server A’s memory can’t answer Server B, so each server fills its own. A shared copy answers both, but every lookup, hit or miss, crosses the network.',
});
