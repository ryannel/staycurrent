// A TTL is a latest time, not a reserved place: a copy evicted early, and expired copies
// that keep their memory until something reclaims them. Counts are the observed ones in
// model.mjs's `measured`; the clocks choreograph an explanation.
import { axis, bar, chip, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { measured, MiB } from './model.mjs';

const fmt = n => Math.round(n).toLocaleString('en-GB');
const outcomeLine = (W, H, lines, small) => text(W / 2, H - 16, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });

// ---- Evicted before its time -------------------------------------------------------
function drawEvicted(t, small) {
  const W = small ? 440 : 760, H = small ? 640 : 490;
  const X0 = small ? 24 : 200, X1 = small ? 416 : 720, LO = 0, HI = 42;
  const x = s => X0 + (X1 - X0) * (s - LO) / (HI - LO);
  const now = HI * phase(t, 0.04, 0.85);
  const rows = small ? [130, 384] : [120, 290];
  const E = measured.early;
  let lines = '', marks = '', labels = '';
  // Row 1: the vase's copy, its lifetime drawn as a dashed box.
  const r1 = rows[0];
  labels += small ? text(X0, r1 - 46, 'The vase’s copy (not read since)', { size: 16, anchor: 'start' }) : text(X0 - 18, r1 + 6, 'The vase’s copy', { size: 17, anchor: 'end' });
  lines += `<rect x="${x(0)}" y="${r1 - 12}" width="${x(30) - x(0)}" height="24" rx="6" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="4 4"/>`;
  labels += text(x(30), r1 - 22, 'expires at 30 s', { size: 15, colour: '--muted', anchor: 'end' });
  const evictAt = E.seconds;
  marks += bar(x(0), x(Math.min(now, evictAt)), r1, '--cache', 24);
  if (now >= evictAt) {
    marks += path(`M${x(evictAt) - 9} ${r1 - 9}L${x(evictAt) + 9} ${r1 + 9}M${x(evictAt) + 9} ${r1 - 9}L${x(evictAt) - 9} ${r1 + 9}`, { colour: '--ink', width: 2.4 });
    const ev = `evicted with ${Math.round(30 - evictAt)} s left`;
    labels += small ? chip(X0, r1 + 112, ev, '--ink', { anchor: 'start', size: 15 }) : chip(x(evictAt) + 16, r1 - 46, ev, '--ink', { anchor: 'start', size: 15 });
    marks += pulse(now, evictAt, x(evictAt), r1, '--ink', 10);
  }
  // The vase's next request misses, and the copy it builds gets a full 30 s from then.
  const askAt = 9, lane = r1 + (small ? 52 : 56);
  if (now >= askAt) {
    lines += `<rect x="${x(askAt)}" y="${lane - 9}" width="${x(askAt + 30) - x(askAt)}" height="18" rx="5" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="4 4"/>`;
    marks += bar(x(askAt), x(Math.min(now, askAt + 30)), lane, '--cache', 18);
    marks += pulse(now, askAt, x(askAt), lane, '--miss', 9);
    const miss = `${askAt} s: next request misses`, rebuilt = `the rebuilt copy expires at ${askAt + 30} s`;
    if (!small) labels += text(X0 - 18, lane + 6, 'Its rebuilt copy', { size: 17, anchor: 'end' });
    labels += text(x(askAt + 30), lane - 17, rebuilt, { size: small ? 14 : 15, anchor: 'end', colour: '--muted' });
    labels += small ? chip(X0, r1 + 150, miss, '--miss', { anchor: 'start', size: 15 }) : chip(x(askAt), lane + 34, miss, '--miss', { anchor: 'start', size: 15 });
  }
  // Row 2: other cards arriving, filling memory.
  const r2 = rows[1];
  labels += small ? text(X0, r2 - 34, 'Other cards saved meanwhile', { size: 16, anchor: 'start' }) : text(X0 - 18, r2 + 6, 'Other cards saved', { size: 17, anchor: 'end' });
  const written = Math.round(E.others * phase(now, 2.0, E.seconds) / 1000) * 1000;
  marks += bar(x(2.0), x(Math.min(now, E.seconds)), r2, '--c1', 24);
  if (now > 2.0) labels += chip(x(E.seconds) + 14, r2, `${fmt(written)} cards`, '--c1', { anchor: 'start', size: 15 });
  lines += axis(X0, X1, r2 + 50, [0, 10, 20, 30, 40], x, s => `${s} s`, { size: 15 });
  // Counters from the run.
  if (now >= 3.2) {
    const cy = r2 + 116;
    labels += text(X0, cy, small ? `Of ${fmt(E.saved)} cards saved like it,` : `Of ${fmt(E.saved)} cards saved like it, ${E.left} were left ${E.seconds} s later.`, { size: 16, anchor: 'start' });
    if (small) labels += text(X0, cy + 24, `${E.left} were left ${E.seconds} s later.`, { size: 16, anchor: 'start' });
    labels += text(X0, cy + (small ? 54 : 30), `evicted_keys ${fmt(E.evicted)} · expired_keys ${E.expired}`, { size: 15, anchor: 'start', colour: '--muted' });
  }
  if (t >= 0.9) labels += outcomeLine(W, H, ['Saved for 30 seconds, gone after 2', 'Saved for 30 s, gone after 2'], small);
  return svg(lines + marks + labels, small, W, H);
}

// ---- Expired, still in memory ------------------------------------------------------
// The 10,000 cards that expire, 100 to a square. Teal while valid; once expired, a filled
// grey square still holds its memory, and an empty outline has been reclaimed. The run's
// readings (series) are interpolated between the moments it took them.
const L = measured.lingering;
const AFTER = 60; // seconds after expiry the run followed
const seriesAt = (a, col) => { const S = L.series; if (a >= S.at(-1)[0]) return S.at(-1)[col]; let i = 1; while (S[i][0] < a) i++; const [p, q] = [S[i - 1], S[i]]; return p[col] + (q[col] - p[col]) * (a - p[0]) / (q[0] - p[0]); };
// The order Redis's walk reaches squares: fixed and scattered, as keys are in its table.
const reclaimOrder = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => ((a * 37 + 11) % 100) - ((b * 37 + 11) % 100));
function drawLingering(t, small) {
  const W = small ? 440 : 760, H = small ? 750 : 510;
  const cols = 10, cell = small ? 24 : 24, gap = 6;
  const X0 = small ? 30 : 40, Y0 = small ? 96 : 90;
  const now = (2 + AFTER) * phase(t, 0.04, 0.8);   // shop seconds 0..62
  const after = Math.max(0, now - 2);
  const expired = now >= 2;
  const reclaimed = expired ? Math.round(seriesAt(after, 1)) : 0;
  const gone = new Set(reclaimOrder.slice(0, Math.floor(reclaimed / 100)));
  let marks = '', labels = '';
  for (let i = 0; i < 100; i++) {
    const x = X0 + (i % cols) * (cell + gap), y = Y0 + Math.floor(i / cols) * (cell + gap);
    if (!expired) marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="var(--cache)"/>`;
    else if (gone.has(i)) marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    else marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="var(--muted)"/>`;
  }
  const gridW = cols * (cell + gap) - gap, gridH = 10 * (cell + gap) - gap;
  labels += text(X0, Y0 - 46, small ? '10,000 cards that expire at 2 s' : '10,000 cards that expire at 2 s, beside 100,000 kept for an hour', { size: 16, anchor: 'start' });
  labels += text(X0, Y0 - 22, 'each square is 100 cards', { size: 15, colour: '--muted', anchor: 'start' });
  const used = expired ? seriesAt(after, 2) : L.used0;
  const rows = [
    [expired ? `${Math.round(after)} s after they expired` : 'still valid', '--muted', 15, 400],
    [`reclaimed: ${fmt(reclaimed)}`, '--ink', 17, 600],
    [`still holding memory: ${fmt(expired ? L.expiring - reclaimed : 0)}`, '--ink', 17, 600],
    [`used memory: ${MiB(used).toFixed(1)} MiB`, '--ink', 17, 400],
  ];
  const tx = small ? X0 : X0 + gridW + 40, ty = small ? Y0 + gridH + 40 : Y0 + 14, dy = small ? 30 : 38;
  rows.forEach(([s, c, size, weight], i) => { labels += text(tx, ty + i * dy, s, { size: small ? size - 1 : size, colour: c, weight, anchor: 'start' }); });
  // Afterwards, and separately: reading each expired card once freed them all.
  if (t >= 0.84) {
    const ny = ty + 4 * dy + (small ? 14 : 24);
    marks += path(`M${tx} ${ny - (small ? 22 : 26)}h${small ? 380 : 300}`, { colour: '--line', width: 1 });
    labels += text(tx, ny, 'Then each was read once:', { size: 16, anchor: 'start' });
    labels += text(tx, ny + (small ? 26 : 30), `all ${fmt(L.expiring)} freed, ${MiB(L.usedAfterReads).toFixed(1)} MiB used`, { size: 16, anchor: 'start', weight: 600 });
  }
  // Key.
  const ky = small ? ty + 4 * dy + 100 : Y0 + gridH + 46;
  [['--cache', 'valid', 'fill'], ['--muted', 'expired, still holding memory', 'fill'], ['--muted', 'reclaimed', 'dash']].forEach(([c, label, kind], i) => {
    const kx = small ? X0 + [0, 90, 0][i] : X0 + [0, 90, 350][i], kyy = small ? ky + (i === 2 ? 30 : 0) : ky;
    marks += kind === 'fill' ? `<rect x="${kx}" y="${kyy - 13}" width="18" height="18" rx="3" fill="var(${c})"/>` : `<rect x="${kx}" y="${kyy - 13}" width="18" height="18" rx="3" fill="none" stroke="var(${c})" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    labels += text(kx + 28, kyy + 2, label, { size: 15, anchor: 'start', colour: '--muted' });
  });
  if (t >= 0.9) labels += outcomeLine(W, H, [`A minute after expiring, ${fmt(L.expiring - L.at60)} of ${fmt(L.expiring)} still held memory`, `A minute on, ${fmt(L.expiring - L.at60)} still held memory`], small);
  return svg(marks + labels, small, W, H);
}

// ---- Evicted, already dead -----------------------------------------------------------
// 400 squares of 250 cards: 95,000 valid (teal) and about 5,000 expired but not yet
// reclaimed (filled grey, as in the second tab). Lowering the limit by 4 MiB makes Redis
// evict; most of what goes is valid, while most expired copies keep their room.
const D = measured.deadEvicted;
function drawDead(t, small) {
  const W = small ? 440 : 760;
  const cols = 20, cell = small ? 15 : 13, gap = small ? 4 : 4, PER = 250;
  const X0 = small ? 30 : 40, Y0 = small ? 84 : 80;
  const deadSq = Math.round(D.dead / PER), validLostSq = Math.round(D.validLost / PER), deadGoneSq = Math.round(D.deadEvicted / PER);
  const total = 400, firstDead = total - deadSq;
  const e = phase(t, 0.35, 0.75);
  // Which squares go: valid ones spread through the grid, dead ones from the dead block.
  const validGone = new Set(Array.from({ length: validLostSq }, (_, k) => Math.floor((k + 0.5) * firstDead / validLostSq)));
  const deadGone = new Set(Array.from({ length: deadGoneSq }, (_, k) => firstDead + 1 + k * 4));
  const order = [...validGone, ...deadGone].sort((a, b) => a - b);
  const goneNow = new Set(order.slice(0, Math.round(order.length * e)));
  let marks = '', labels = '';
  for (let i = 0; i < total; i++) {
    const x = X0 + (i % cols) * (cell + gap), y = Y0 + Math.floor(i / cols) * (cell + gap);
    const dead = i >= firstDead;
    if (goneNow.has(i)) { marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="none" stroke="var(${dead ? '--muted' : '--miss'})" stroke-width="1.4"${dead ? ' stroke-dasharray="3 2"' : ''}/>`; continue; }
    marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="var(${dead ? '--muted' : '--cache'})"/>`;
  }
  const gridW = cols * (cell + gap) - gap, gridH = (total / cols) * (cell + gap) - gap;
  labels += text(X0, Y0 - 30, small ? 'Each square is 250 cards' : 'Each square is 250 cards: valid copies, and expired ones not yet freed', { size: 15, colour: '--muted', anchor: 'start' });
  const rows = [
    [`evicted_keys: ${fmt(D.evicted * e)}`, '--ink', 600],
    [`valid copies lost: ${fmt(D.validLost * e)}`, '--miss', 600],
    [`expired copies removed: ${fmt(D.deadEvicted * e)}`, '--muted', 400],
    [`expired copies still held: ${fmt(D.dead - (D.dead - D.deadHeld) * e)}`, '--muted', 400],
  ];
  const tx = small ? X0 : X0 + gridW + 36, ty = small ? Y0 + gridH + 40 : Y0 + 30;
  if (t > 0.3) labels += text(tx, ty, small ? 'Limit lowered by 4 MiB:' : 'The limit is lowered by 4 MiB', { size: 16, anchor: 'start' });
  rows.forEach(([s, c, w], i) => { labels += text(tx, ty + 36 + i * 32, s, { size: 16, colour: c, weight: w, anchor: 'start' }); });
  // Key.
  const ky = small ? ty + 36 + rows.length * 32 + 20 : ty + 36 + rows.length * 32 + 30;
  [['--cache', 'valid', 'fill'], ['--muted', 'expired, not yet freed', 'fill'], ['--miss', 'valid, evicted', 'line'], ['--muted', 'expired, evicted', 'dash']].forEach(([c, label, kind], i) => {
    const kx = tx, kyy = ky + i * 28;
    marks += kind === 'fill' ? `<rect x="${kx}" y="${kyy - 13}" width="16" height="16" rx="2" fill="var(${c})"/>` : `<rect x="${kx}" y="${kyy - 13}" width="16" height="16" rx="2" fill="none" stroke="var(${c})" stroke-width="1.4"${kind === 'dash' ? ' stroke-dasharray="3 2"' : ''}/>`;
    labels += text(kx + 26, kyy + 1, label, { size: 15, anchor: 'start', colour: '--muted' });
  });
  const H = small ? ky + 4 * 28 + 60 : Math.max(Y0 + gridH + 80, ky + 4 * 28 + 50);
  if (t >= 0.9) labels += outcomeLine(W, H, [`${fmt(D.validLost)} of the ${fmt(D.evicted)} keys evicted were still valid`, `${fmt(D.validLost)} of ${fmt(D.evicted)} evicted were valid`], small);
  return svg(marks + labels, small, W, H);
}

const ttlAlts = {
  evicted: `The vase’s copy is saved with 30 seconds to live and not read again. Two seconds later ${fmt(measured.early.others)} other cards are saved into a cache with room for about ${fmt(Math.round((measured.early.saved + measured.early.others - measured.early.evicted) / 1000) * 1000)}, and the vase’s copy is evicted with ${Math.round(30 - measured.early.seconds)} seconds left; its next request misses and builds it again. The vase’s next request, at 9 seconds, misses and builds a new copy, which may live 30 seconds from then, to 39 seconds. In the test, of ${fmt(measured.early.saved)} cards saved like it, ${measured.early.left} were left ${measured.early.seconds} seconds later: Redis counted ${fmt(measured.early.evicted)} evictions and no expiries.`,
  lingering: `Redis holds 110,000 cards: 100,000 kept for an hour and 10,000 that expire after 2 seconds. Once they expire they can no longer be read, but they still occupy memory. Thirteen seconds later, Redis’s background expiry had removed ${fmt(L.at13)} of them, and a minute later ${fmt(L.at60)}, so ${fmt(L.expiring - L.at60)} still held memory; used memory had barely moved from ${MiB(L.used0).toFixed(1)} MiB. Afterwards, reading each expired card once removed all of them, and used memory fell to ${MiB(L.usedAfterReads).toFixed(1)} MiB.`,
  dead: `Redis holds 95,000 valid cards and ${fmt(D.dead)} that have expired but not yet been freed. Its limit is lowered by 4 MiB, so it must evict. evicted_keys rises by ${fmt(D.evicted)}, but only ${fmt(D.deadEvicted)} of those were expired copies; ${fmt(D.validLost)} were valid, while ${fmt(D.deadHeld)} expired copies kept their room.`,
};
export const ttl = makeScene({
  title: 'A lifetime is not a reservation',
  duration: 12000,
  defaultVariant: 'evicted',
  actions: [{ value: 'evicted', label: 'Evicted early' }, { value: 'lingering', label: 'Expired, still in memory' }, { value: 'dead', label: 'Evicting at the limit' }],
  draw: (t, v, small) => v === 'lingering' ? drawLingering(t, small) : v === 'dead' ? drawDead(t, small) : drawEvicted(t, small),
  alt: ttlAlts.evicted,
  altFor: v => ttlAlts[v] ?? ttlAlts.evicted,
  textAlternative: `Evicted early: ${ttlAlts.evicted} Expired, still in memory: ${ttlAlts.lingering} Evicting at the limit: ${ttlAlts.dead}`,
  caption: 'Three runs on a test Redis 7.0.15 server, measured: a copy evicted long before its TTL ran out, expired copies still holding memory a minute later, and a full server evicting valid copies while expired ones stayed.',
});
