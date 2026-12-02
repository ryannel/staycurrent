// A TTL is a latest time, not a reserved place: a copy evicted early, and expired copies
// that keep their memory until something reclaims them. Counts are the observed ones in
// model.mjs's `measured`; the clocks choreograph an explanation.
import { axis, bar, chip, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { measured, MiB } from './model.mjs';

const fmt = n => Math.round(n).toLocaleString('en-GB');
const outcomeLine = (W, H, lines, small) => text(W / 2, H - 16, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });

// ---- Evicted before its time -------------------------------------------------------
function drawEvicted(t, small) {
  const W = small ? 440 : 760, H = small ? 530 : 400;
  const X0 = small ? 24 : 200, X1 = small ? 416 : 720, LO = 0, HI = 32;
  const x = s => X0 + (X1 - X0) * (s - LO) / (HI - LO);
  const now = HI * phase(t, 0.04, 0.85);
  const rows = small ? [130, 300] : [110, 210];
  const E = measured.early;
  let lines = '', marks = '', labels = '';
  // Row 1: the vase's copy.
  const r1 = rows[0];
  labels += small ? text(X0, r1 - 34, 'The vase’s copy (not read since)', { size: 16, anchor: 'start' }) : text(X0 - 18, r1 + 6, 'The vase’s copy', { size: 17, anchor: 'end' });
  lines += `<rect x="${x(0)}" y="${r1 - 12}" width="${x(30) - x(0)}" height="24" rx="6" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="4 4"/>`;
  labels += text(x(30), r1 - 22, 'expires at 30 s', { size: 15, colour: '--muted', anchor: 'end' });
  const evictAt = E.seconds;
  marks += bar(x(0), x(Math.min(now, evictAt)), r1, '--cache', 24);
  if (now >= evictAt) {
    marks += path(`M${x(evictAt) - 9} ${r1 - 9}L${x(evictAt) + 9} ${r1 + 9}M${x(evictAt) + 9} ${r1 - 9}L${x(evictAt) - 9} ${r1 + 9}`, { colour: '--miss', width: 2.4 });
    labels += chip(x(evictAt) + 16, r1 + 40, `evicted with ${Math.round(30 - evictAt)} s left`, '--miss', { anchor: 'start', size: 15 });
    marks += pulse(now, evictAt, x(evictAt), r1, '--miss', 10);
  }
  // A later request for the vase misses and builds it again.
  const askAt = 9;
  if (now >= askAt) {
    labels += small ? chip(x(askAt) + 40, r1 + 84, 'next request: miss', '--miss', { size: 15 }) : chip(x(askAt), r1 - 46, 'next request: miss', '--miss', { size: 15 });
    marks += bar(x(askAt), x(Math.min(now, 30)), r1, '--cache', 24, 0.55);
  }
  // Row 2: other cards arriving, filling memory.
  const r2 = rows[1];
  labels += small ? text(X0, r2 - 34, 'Other cards saved meanwhile', { size: 16, anchor: 'start' }) : text(X0 - 18, r2 + 6, 'Other cards saved', { size: 17, anchor: 'end' });
  const written = Math.round(E.others * phase(now, 2.0, E.seconds) / 1000) * 1000;
  marks += bar(x(2.0), x(Math.min(now, E.seconds)), r2, '--c1', 24, 0.75);
  if (now > 2.0) labels += chip(x(E.seconds) + 14, r2, `${fmt(written)} cards`, '--c1', { anchor: 'start', size: 15 });
  lines += axis(X0, X1, r2 + 50, [0, 10, 20, 30], x, s => `${s} s`, { size: 15 });
  // Counters from the run.
  if (now >= 3.2) {
    const cy = r2 + 120;
    labels += text(X0, cy, small ? `Of ${fmt(E.saved)} cards saved like it,` : `Of ${fmt(E.saved)} cards saved like it, ${E.left} were left ${E.seconds} s later.`, { size: 16, anchor: 'start' });
    if (small) labels += text(X0, cy + 24, `${E.left} were left ${E.seconds} s later.`, { size: 16, anchor: 'start' });
    labels += text(X0, cy + (small ? 54 : 30), `evicted_keys ${fmt(E.evicted)} · expired_keys ${E.expired}`, { size: 15, anchor: 'start', colour: '--muted' });
  }
  if (t >= 0.9) labels += outcomeLine(W, H, ['Its 30 seconds were a limit, not a reservation', '30 s was a limit, not a reservation'], small);
  return svg(lines + marks + labels, small, W, H);
}

// ---- Expired, still in memory ------------------------------------------------------
const L = measured.lingering;
const AFTER = 60; // seconds after expiry the run followed
const reclaimedAt = a => a <= 13 ? L.at13 * a / 13 : L.at13 + (L.at60 - L.at13) * (a - 13) / (AFTER - 13);
const usedAt = a => a <= 13 ? L.used0 + (L.used13 - L.used0) * a / 13 : L.used13 + (L.used60 - L.used13) * (a - 13) / (AFTER - 13);
function drawLingering(t, small) {
  const W = small ? 440 : 760, H = small ? 620 : 430;
  const cols = small ? 10 : 11, cell = 26, gap = 6;
  const X0 = small ? 30 : 40, Y0 = 70;
  const now = (2 + AFTER) * phase(t, 0.04, 0.66);   // shop seconds 0..62
  const after = Math.max(0, now - 2);
  const reads = phase(t, 0.7, 0.82);                // then every expired card is read once
  const reclaimed = now < 2 ? 0 : Math.round(reclaimedAt(after));
  let marks = '', labels = '';
  for (let i = 0; i < 110; i++) {
    const x = X0 + (i % cols) * (cell + gap), y = Y0 + Math.floor(i / cols) * (cell + gap);
    if (i < 100) { marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="var(--cache)" opacity="0.8"/>`; continue; }
    const j = i - 100, gone = reads >= (j + 1) / 10 || (reads === 0 && reclaimed >= (j + 1) * 1000);
    if (gone) { marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="none" stroke="var(--line)" stroke-width="1"/>`; continue; }
    if (now < 2) marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="var(--c2)" opacity="0.85"/>`;
    else marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="var(--color-surface)" stroke="var(--muted)" stroke-width="1.6" stroke-dasharray="3 3"/>`;
  }
  const gridW = cols * (cell + gap) - gap, gridH = Math.ceil(110 / cols) * (cell + gap) - gap;
  const used = reads > 0 ? L.used60 + (L.usedAfterReads - L.used60) * ease(reads) : usedAt(after);
  const lines = [
    ['Each square is 1,000 cards', '--muted', 15, 400],
    [now < 2 ? `${fmt(L.expiring)} expire at 2 s` : `${fmt(L.expiring)} expired`, '--ink', 17, 400],
    [`reclaimed: ${fmt(reads >= 1 ? L.expiring : reclaimed + (L.expiring - reclaimed) * reads)}`, '--ink', 17, 600],
    [`used memory: ${MiB(used).toFixed(1)} MiB`, '--ink', 17, 600],
  ];
  if (small) {
    const y = Y0 + gridH + 40;
    lines.forEach(([s, c, size, weight], i) => { labels += text(X0, y + i * 30, s, { size: size - 1, colour: c, weight, anchor: 'start' }); });
    if (now >= 2) labels += text(X0 + gridW, y + 30, reads > 0 ? 'then read' : `${Math.round(after)} s after`, { size: 15, colour: '--muted', anchor: 'end' });
  } else {
    const x = X0 + gridW + 36;
    lines.forEach(([s, c, size, weight], i) => { labels += text(x, Y0 + 14 + i * 40, s, { size, colour: c, weight, anchor: 'start' }); });
    if (now >= 2) labels += text(x, Y0 + 14 + 4 * 40, reads > 0 ? 'then each expired card is read once' : `${Math.round(after)} s after they expired`, { size: 15, colour: '--muted', anchor: 'start' });
  }
  if (t >= 0.88) labels += outcomeLine(W, H, [`A minute after expiring, ${fmt(L.expiring - L.at60)} of ${fmt(L.expiring)} still held memory`, `A minute on, ${fmt(L.expiring - L.at60)} still held`], small);
  return svg(marks + labels, small, W, H);
}

// ---- Evicted, already dead -----------------------------------------------------------
// 400 squares of 250 cards: 95,000 valid (teal) and about 5,000 expired but not yet
// reclaimed (dashed). Lowering the limit by 4 MiB makes Redis evict; most of what goes
// is valid, while most expired copies keep their room.
const D = measured.deadEvicted;
function drawDead(t, small) {
  const W = small ? 440 : 760, H = small ? 700 : 440;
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
    if (goneNow.has(i)) { marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="none" stroke="var(--miss)" stroke-width="1.4"/>`; continue; }
    marks += dead ? `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="var(--color-surface)" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="3 2"/>`
      : `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="var(--cache)" opacity="0.8"/>`;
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
  if (t >= 0.9) labels += outcomeLine(W, H, ['Dead copies kept their room while valid ones were evicted', 'Valid copies went; dead ones stayed'], small);
  return svg(marks + labels, small, W, H);
}

const ttlAlts = {
  evicted: `The vase’s copy is saved with 30 seconds to live and not read again. Two seconds later ${fmt(measured.early.others)} other cards are saved into a cache with room for about ${fmt(measured.room32)}, and the vase’s copy is evicted with ${Math.round(30 - measured.early.seconds)} seconds left; its next request misses and builds it again. In the test, of ${fmt(measured.early.saved)} cards saved like it, ${measured.early.left} were left ${measured.early.seconds} seconds later: Redis counted ${fmt(measured.early.evicted)} evictions and no expiries.`,
  lingering: `Redis holds 110,000 cards: 100,000 kept for an hour and 10,000 that expire after 2 seconds. Once they expire they can no longer be read, but they still occupy memory. Thirteen seconds later, Redis’s background expiry had removed ${fmt(L.at13)} of them, and a minute later ${fmt(L.at60)}; used memory had barely moved from ${MiB(L.used0).toFixed(1)} MiB. Reading each expired card once removed all of them, and used memory fell to ${MiB(L.usedAfterReads).toFixed(1)} MiB.`,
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
  caption: 'Three runs on a test Redis 7.0.15 server, measured. A copy’s lifetime says when it must go; memory decides whether it stays that long, and when its bytes are actually freed.',
});
