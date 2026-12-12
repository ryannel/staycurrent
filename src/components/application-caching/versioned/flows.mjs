// Flow-register figures for "Versioned cache fills": who holds the £20 card when the
// delete runs, the card key's states, and a fill token that survives a failover.
// Clocks choreograph an explanation; they are not timings.
import { app, cache, chip, curve, database, disc, makeScene, path, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const OLD = '--miss', GOOD = '--cache', A = '--c1', UPD = '--c2';

// ---- What the delete can reach ------------------------------------------------------
function reachLayout(small) {
  return small
    ? { W: 440, H: 620, S: [70, 400], C: [190, 150], DB: [370, 400], U: [370, 60] }
    : { W: 760, H: 440, S: [120, 250], C: [380, 115], DB: [640, 250], U: [640, 75] };
}
function reach(now, token, small) {
  const { W, H, S, C, DB, U } = reachLayout(small);
  const L = { ask: [0.6, 1.4], read: [1.8, 2.5], back: [2.5, 3.2], commit: [3.8, 4.5], del: [4.9, 5.7], save: [6.4, 7.3] };
  const bSC = -30, bSD = 40, bUC = -20;
  const cs = small ? 17 : 16;
  let s = curve(S, C, bSC) + curve(S, DB, bSD) + curve(U, DB, 0) + curve(U, C, bUC);
  // The price change's label sits above its icon, clear of the paths leaving it.
  s += server(...S, 'Server A') + app(...U, '') + text(U[0], U[1] - 34, 'Price change');
  const price = now >= L.commit[1] ? '£22' : '£20';
  s += database(...DB, 'Database', '', now >= L.read[1] && now < L.back[1]);
  s += chip(DB[0], DB[1] + 4, price, '--db', { size: cs });
  if (now >= L.commit[1]) s += pulse(now, L.commit[1], ...DB, '--db', 40);
  // The cache's contents.
  const held = token && now >= L.ask[1] && now < L.del[1];
  const saved = !token && now >= L.save[1];
  s += cache(...C, { filled: saved, stale: saved, label: '' });
  s += text(C[0], C[1] - 54, 'Cache', { size: 21 });
  if (held) s += chip(C[0], C[1], 'filling A', A, { size: cs, dash: '4 4' });
  if (saved) s += chip(C[0], C[1], '£20', OLD, { size: cs });
  // What happened at the cache, under the ring.
  // On a phone the note sits to the right of the ring, clear of the paths below it.
  const note = (msg, colour = '--muted') => small
    ? text(C[0] + 48, C[1] + 44, msg, { size: 16, weight: 600, colour, anchor: 'start' })
    : text(C[0], C[1] + 64, msg, { size: 17, weight: 600, colour });
  const say = (wide, narrow) => small ? narrow : wide;
  if (!token && now >= L.ask[1] && now < L.del[0]) s += note('miss');
  if (token && now >= L.ask[1] && now < L.del[0]) s += note(say('miss: A reserves', 'A reserves'));
  if (now >= L.del[1] && now < L.save[0]) s += note(token ? say('delete removes A’s token', 'token removed') : say('delete: nothing there', 'nothing there'), '--ink');
  if (now >= L.save[1]) s += note(token ? say('save refused: token gone', 'save refused') : say('late save lands', 'late save'), OLD);
  // The delete stays on the settled frame: a quiet chip on its path, once it has arrived.
  if (now >= L.del[1]) {
    const at = small ? [U[0] - 36, U[1] + 62] : [(U[0] + C[0]) / 2 + 20, (U[1] + C[1]) / 2 - 30];
    s += chip(...at, token ? 'DEL: token removed' : 'DEL: nothing there', UPD, { size: small ? 14 : 15 });
  }
  s += pulse(now, L.ask[1], ...C, A, 37);
  s += pulse(now, L.del[1], ...C, UPD, 37);
  s += pulse(now, L.save[1], ...C, token ? OLD : OLD, 37);
  // Server A's own memory.
  if (now >= L.back[1]) {
    const heldY = small ? S[1] + 98 : S[1] - 74;
    s += chip(S[0], heldY, '£20', A, { size: cs });
    s += text(S[0] + (small ? -14 : 0), small ? heldY + 34 : heldY - 28, 'in A’s memory', { size: small ? 16 : 15, colour: '--muted', anchor: small ? 'start' : 'middle' });
  }
  // Movements.
  s += travel(now, ...L.ask, S, C, token ? 'reserve' : 'GET', A, { bend: bSC, size: cs });
  s += travel(now, ...L.read, S, DB, 'read', A, { bend: bSD, size: cs });
  s += travel(now, ...L.back, DB, S, '£20', A, { bend: bSD, size: cs });
  s += travel(now, ...L.commit, U, DB, '£22', UPD, { size: cs });
  s += travel(now, ...L.del, U, C, 'DEL', UPD, { bend: bUC, size: cs });
  s += travel(now, ...L.save, S, C, '£20', A, { bend: bSC, size: cs });
  if (now >= 8.6) s += text(W / 2, H - 20, token ? 'Cache empty: the next miss reads £22' : 'Cache £20 · database £22', { size: small ? 20 : 22, weight: 600 });
  return svg(s, small, W, H);
}
const reachAlts = {
  plain: 'Server A misses the empty cache and reads £20 from the database, so the £20 card is in A’s memory. The price change commits £22 and sends a delete to the cache, which finds nothing to remove. A then saves its £20 card, and the cache holds £20 while the database holds £22.',
  token: 'Server A misses and first puts a token, “filling A”, in the card’s key. It reads £20 from the database. The price change commits £22 and its delete removes the token. When A tries to save its £20 card, its token is gone, so the save is refused and the cache stays empty until the next miss reads £22.',
};
export const reachScene = makeScene({
  title: 'What the delete can reach',
  duration: 10000,
  defaultVariant: 'plain',
  actions: [{ value: 'plain', label: 'Plain fill' }, { value: 'token', label: 'With a fill token' }],
  draw: (t, v, small) => reach(t * 10, v === 'token', small),
  alt: reachAlts.plain,
  altFor: v => reachAlts[v] ?? reachAlts.plain,
  textAlternative: `Plain fill: ${reachAlts.plain} With a fill token: ${reachAlts.token}`,
  caption: 'Server A’s fill on its own, without Server B. During a plain fill the £20 card sits in A’s memory, where the delete can’t reach it. With a fill token, part of the fill is in the cache from the start, and the delete removes it.',
});

// ---- The card key's states --------------------------------------------------------------
function statesLayout(small) {
  return small
    ? { W: 440, H: 640, N: [[150, 90], [150, 280], [150, 470]], R: 46 }
    : { W: 760, H: 440, N: [[120, 160], [380, 160], [640, 160]], R: 50 };
}
const NODE = ['empty', 'filling A', '£20 card'];
// Each transition: from, to, label, and where its arc bends.
function arcs(small) {
  const { N, R } = statesLayout(small);
  if (small) {
    const [e, f, c] = N;
    return {
      reserve: { a: [e[0] + R * 0.7, e[1] + R * 0.7], b: [f[0] + R * 0.7, f[1] - R * 0.7], c: [e[0] + 110, (e[1] + f[1]) / 2], label: 'reserve', lx: e[0] + 98, ly: (e[1] + f[1]) / 2 + 6, anchor: 'start' },
      publish: { a: [f[0] + R * 0.7, f[1] + R * 0.7], b: [c[0] + R * 0.7, c[1] - R * 0.7], c: [f[0] + 110, (f[1] + c[1]) / 2], label: 'publish, token matches', lx: f[0] + 98, ly: (f[1] + c[1]) / 2 + 6, anchor: 'start' },
      dropF: { a: [f[0] - R * 0.7, f[1] - R * 0.7], b: [e[0] - R * 0.7, e[1] + R * 0.7], c: [f[0] - 90, (e[1] + f[1]) / 2], label: '' },
      dropC: { a: [c[0] - R, c[1]], b: [e[0] - R, e[1]], c: [c[0] - 210, (e[1] + c[1]) / 2], label: '' },
    };
  }
  const [e, f, c] = N;
  return {
    reserve: { a: [e[0] + R * 0.7, e[1] - R * 0.7], b: [f[0] - R * 0.7, f[1] - R * 0.7], c: [(e[0] + f[0]) / 2, e[1] - 130], label: 'reserve', lx: (e[0] + f[0]) / 2, ly: e[1] - 86, anchor: 'middle' },
    publish: { a: [f[0] + R * 0.7, f[1] - R * 0.7], b: [c[0] - R * 0.7, c[1] - R * 0.7], c: [(f[0] + c[0]) / 2, f[1] - 130], label: 'publish, token matches', lx: (f[0] + c[0]) / 2, ly: f[1] - 86, anchor: 'middle' },
    dropF: { a: [f[0] - R * 0.7, f[1] + R * 0.7], b: [e[0] + R * 0.7, e[1] + R * 0.7], c: [(e[0] + f[0]) / 2, e[1] + 120], label: '' },
    dropC: { a: [c[0] - R * 0.3, c[1] + R], b: [e[0] + R * 0.3, e[1] + R], c: [(e[0] + c[0]) / 2, e[1] + 250], label: '' },
  };
}
const qp = (a, c, b, p) => [(1 - p) ** 2 * a[0] + 2 * (1 - p) * p * c[0] + p * p * b[0], (1 - p) ** 2 * a[1] + 2 * (1 - p) * p * c[1] + p * p * b[1]];
const ease = p => p * p * (3 - 2 * p);
const stateRuns = {
  'publish-first': [['reserve', 0.8, 2.2], ['publish', 3.2, 4.6], ['dropC', 5.8, 7.4]],
  'delete-first': [['reserve', 0.8, 2.2], ['dropF', 3.2, 4.6]],
};
function states(now, variant, small) {
  const { W, H, N, R } = statesLayout(small);
  const A_ = arcs(small);
  const run = stateRuns[variant] ?? stateRuns['publish-first'];
  // Which state the key is in now.
  let at = 0;
  for (const [k, , end] of run) if (now >= end) at = { reserve: 1, publish: 2, dropF: 0, dropC: 0 }[k];
  let s = '';
  const used = new Set(run.filter(([, start]) => now >= start).map(([k]) => k));
  for (const [k, a] of Object.entries(A_)) {
    const on = used.has(k);
    const colour = on ? (k.startsWith('drop') ? UPD : k === 'publish' ? GOOD : A) : '--line';
    s += path(`M${a.a[0]} ${a.a[1]}Q${a.c[0]} ${a.c[1]} ${a.b[0]} ${a.b[1]}`, { colour, width: on ? 2 : 1.6, dash: k.startsWith('drop') ? '5 5' : '' });
    // Arrowhead at b, pointing along the curve's end tangent.
    const dx = a.b[0] - a.c[0], dy = a.b[1] - a.c[1], len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    s += path(`M${a.b[0] - 10 * ux + 6 * uy} ${a.b[1] - 10 * uy - 6 * ux}L${a.b[0]} ${a.b[1]}L${a.b[0] - 10 * ux - 6 * uy} ${a.b[1] - 10 * uy + 6 * ux}`, { colour, width: on ? 2 : 1.6 });
    if (a.label) s += text(a.lx, a.ly, a.label, { size: small ? 17 : 17, colour: on ? '--ink' : '--muted', anchor: a.anchor, weight: on ? 600 : 400 });
  }
  // The two delete arcs share a key instead of labels, which would sit on the arcs.
  {
    const ky = small ? N[2][1] + 78 : H - 70;
    s += path(`M24 ${ky}H58`, { colour: UPD, width: 2, dash: '5 5' }) + text(68, ky + 6, 'delete or expiry', { size: 17, anchor: 'start', colour: used.has('dropF') || used.has('dropC') ? '--ink' : '--muted' });
  }
  N.forEach(([x, y], i) => {
    const current = i === at;
    const ring = current ? (i === 1 ? A : '--ink') : '--muted';
    s += `<circle cx="${x}" cy="${y}" r="${R}" fill="var(--color-surface)" stroke="var(${ring})" stroke-width="${current ? 2.4 : 1.6}"${i === 1 ? ' stroke-dasharray="5 4"' : ''}/>`;
    s += text(x, y + 6, NODE[i], { size: small ? 17 : 18, weight: current ? 600 : 400, colour: current ? '--ink' : '--muted' });
  });
  // The key's journey: a disc travelling along each transition as it happens.
  for (const [k, start, end] of run) {
    if (now < start || now >= end) continue;
    const a = A_[k];
    const [x, y] = qp(a.a, a.c, a.b, ease(phase(now, start, end)));
    s += disc(x, y, k.startsWith('drop') ? UPD : A, 8);
  }
  // In the delete-first story, A's publish arrives at an empty key.
  if (variant === 'delete-first' && now >= 5.4) {
    const [x, y] = N[0];
    const nx = small ? W - 8 : x, ny = small ? y : y - R - 72;
    s += pulse(now, 5.4, x, y, OLD, R);
    // On a desktop the chip sits above the node, with a short dashed line down to it.
    if (!small) s += path(`M${x} ${ny + 15}V${y - R - 4}`, { colour: OLD, width: 1.6, dash: '3 4' });
    s += chip(nx, ny, 'publish: no match', OLD, { size: 16, anchor: small ? 'end' : 'middle' });
  }
  if (now >= 8.2) s += text(small ? W / 2 + 40 : W / 2, H - 18, variant === 'delete-first' ? 'Delete first: the publish finds no match' : 'Publish first: the delete removes the card', { size: small ? 18 : 21, weight: 600 });
  return svg(s, small, W, H);
}
const stateAlts = {
  'publish-first': 'The card’s key starts empty. A reserve puts “filling A” in it. A’s publish finds its own token and replaces it with the £20 card. Then the delete removes the card, and the key is empty again: no £20 is left.',
  'delete-first': 'The card’s key starts empty. A reserve puts “filling A” in it. The delete removes the token, and the key is empty again. When A’s publish arrives, it finds no token to match and stores nothing: no £20 is left.',
};
export const statesScene = makeScene({
  title: 'The card key’s three states',
  duration: 10000,
  defaultVariant: 'publish-first',
  actions: [{ value: 'publish-first', label: 'Publish first' }, { value: 'delete-first', label: 'Delete first' }],
  draw: (t, v, small) => states(t * 10, v, small),
  alt: stateAlts['publish-first'],
  altFor: v => stateAlts[v] ?? stateAlts['publish-first'],
  textAlternative: `The key is empty, holds a token, or holds a card. Reserve moves it from empty to the token; a publish whose token matches moves it from the token to the card; a delete or expiry empties it from either. Publish first: ${stateAlts['publish-first']} Delete first: ${stateAlts['delete-first']}`,
  caption: 'The key holds nothing, a token or a card. If A’s publish lands before the delete, the delete removes the card it saved, and if the delete lands first, the publish finds no token. Both orders end without the £20 card.',
});

// ---- A token that survives a failover ------------------------------------------------
function foLayout(small) {
  return small
    ? { W: 440, H: 600, U: [80, 70], S: [220, 440], P: [120, 250], R2: [330, 250], t: 17 }
    : { W: 760, H: 520, U: [80, 190], S: [400, 380], P: [250, 190], R2: [580, 190], t: 19 };
}
function failover(now, guarded, small) {
  const { W, H, U, S, P, R2, t } = foLayout(small);
  const L = { reserve: [0.6, 1.4], copy: [1.7, 2.5], del: [3.4, 4.2], fail: 4.8, promote: 5.6, save: [6.4, 7.4] };
  const cs = 16;
  const tag = guarded ? 'filling A · 7f3a' : 'filling A';
  let s = curve(U, P, small ? 10 : 0) + curve(S, P, small ? 10 : 20) + curve(P, R2, 0, { dash: '2 5' }) + curve(S, R2, small ? 10 : 20);
  s += app(...U, '') + text(U[0], U[1] - 34, 'Price change') + server(...S, 'Server A');
  const failed = now >= L.fail;
  // The primary.
  s += `<circle cx="${P[0]}" cy="${P[1]}" r="40" fill="var(--color-surface)" stroke="var(${failed ? '--muted' : '--ink'})" stroke-width="1.8"${failed ? ' stroke-dasharray="3 5"' : ''}/>`;
  s += text(P[0], P[1] - 56, failed ? 'Primary: down' : 'Primary', { size: t, colour: failed ? '--muted' : '--ink' });
  if (guarded) s += text(P[0] - 22, P[1] + 62, 'run 7f3a', { size: 16, colour: '--muted', anchor: 'end' });
  if (now >= L.reserve[1] && now < L.del[1]) s += chip(P[0], P[1], tag, A, { size: small ? 15 : cs, dash: '4 4' });
  if (failed) s += path(`M${P[0] - 14} ${P[1] - 14}L${P[0] + 14} ${P[1] + 14}M${P[0] + 14} ${P[1] - 14}L${P[0] - 14} ${P[1] + 14}`, { colour: OLD, width: 2.4 });
  // The replica, promoted after the failure.
  const promoted = now >= L.promote;
  const savedOld = !guarded && now >= L.save[1];
  s += cache(...R2, { filled: savedOld, stale: savedOld, label: '' });
  s += text(R2[0], R2[1] - 56, promoted ? 'Replica: now primary' : 'Replica', { size: t, weight: promoted ? 600 : 400 });
  if (guarded) s += text(R2[0] + 22, R2[1] + 62, 'run c21e', { size: 16, colour: '--muted', anchor: 'start' });
  if (now >= L.copy[1] && !savedOld) s += chip(R2[0], R2[1], tag, A, { size: small ? 15 : cs, dash: '4 4' });
  if (savedOld) s += chip(R2[0], R2[1], '£20', OLD, { size: cs });
  // Notes between the two servers, above the replication line.
  const mid = [(P[0] + R2[0]) / 2, P[1] - 14];
  if (now >= L.copy[0] && now < L.del[1]) s += text(...mid, 'copied', { size: 16, colour: '--muted' });
  if (now >= L.del[1] && now < L.save[0]) s += text(...mid, small ? 'not copied' : 'delete not copied', { size: 16, weight: 600, colour: '--ink' });
  // The primary keeps a note that the delete reached it, on the settled frame too.
  if (now >= L.del[1]) s += text(P[0], P[1] - 80, small ? 'got the DEL' : 'the DEL removed its token', { size: 15, colour: '--muted' });
  // A holds its £20 card from the start of the story.
  if (now >= L.reserve[1]) s += chip(S[0] + 46, S[1], 'read £20', A, { size: cs, anchor: 'start' });
  s += travel(now, ...L.reserve, S, P, 'reserve', A, { bend: small ? 10 : 20, size: cs });
  s += travel(now, ...L.copy, P, R2, tag, A, { size: small ? 14 : cs });
  s += travel(now, ...L.del, U, P, 'DEL', UPD, { bend: small ? 10 : 0, size: cs });
  s += pulse(now, L.del[1], ...P, UPD, 40);
  s += travel(now, ...L.save, S, R2, '£20', A, { bend: small ? 10 : 20, size: cs });
  s += pulse(now, L.save[1], ...R2, OLD, 40);
  if (now >= L.save[1]) s += text(R2[0], R2[1] - 86, guarded ? (small ? 'c21e ≠ 7f3a: refused' : 'run c21e ≠ 7f3a: refused') : 'token matches: saved', { size: 17, weight: 600, colour: OLD });
  if (now >= 8.6) s += text(W / 2, H - 18, guarded ? (small ? 'Wrong server: £20 refused' : 'Restored token, wrong server: £20 refused') : 'The token came back: £20 cached', { size: small ? 19 : 22, weight: 600 });
  return svg(s, small, W, H);
}
const foAlts = {
  token: 'Server A reserves the card’s key on the primary, and replication copies the token to the replica. The price change’s delete removes the token on the primary, but the primary fails before the delete is copied. The replica is promoted, still holding A’s token. A’s save of its £20 card finds its token there and is accepted.',
  run: 'The same failover, with the server’s run ID written into the token: “filling A” on run 7f3a. The promoted replica has its own run ID, c21e, so when A saves, the token no longer matches the server it is on, and the £20 card is refused.',
};
export const failoverScene = makeScene({
  title: 'A token that comes back',
  duration: 10000,
  defaultVariant: 'token',
  actions: [{ value: 'token', label: 'Token only' }, { value: 'run', label: 'Token and run ID' }],
  draw: (t, v, small) => failover(t * 10, v === 'run', small),
  alt: foAlts.token,
  altFor: v => foAlts[v] ?? foAlts.token,
  textAlternative: `Token only: ${foAlts.token} Token and run ID: ${foAlts.run}`,
  caption: 'A promoted replica, or a restore from a snapshot, can hold a token that the delete had already removed, and A’s publish then matches it. With the server’s run ID written into the token, the old copy no longer matches.',
});
