// The mug's price rises from £20 to £22. Three ways the cached £20 card can end:
// 'commit-first': commit, then delete; the next miss reads £22.
// 'delete-first': delete, then commit; a read in the gap saves £20 again.
// 'expiry': no delete; the old card is served until its 30-second lifetime ends.
// 'late-save': a read that fetched £20 before the commit saves it after the delete; the
// old price is then served until 30 seconds after that late save.
// Positions are fractions of a timeline that is broken where 30 seconds pass.
import { bar, chip, makeScene, path, pulse, svg, text } from './ink.mjs';

const D = 10;
const OLD = '--miss', GOOD = '--cache';
const variants = {
  'commit-first': {
    commit: 0.16, del: 0.40,
    cache: [{ from: 0, to: 0.40, label: '£20', ok: false, oldFrom: 0.16 }, { from: 0.64, to: 1, label: '£22', ok: true }],
    reads: [{ at: 0.28, hit: true, value: '£20', ok: false }, { at: 0.56, hit: false, value: '£22', ok: true, save: 0.64 }, { at: 0.84, hit: true, value: '£22', ok: true }],
    outcome: ['From the delete on, readers get £22', 'Readers get £22 after the delete'],
  },
  'delete-first': {
    del: 0.14, commit: 0.48, skip: 0.78, expire: 0.90,
    cache: [{ from: 0, to: 0.14, label: '£20', ok: true }, { from: 0.36, to: 0.90, label: '£20', ok: false, oldFrom: 0.48 }],
    reads: [{ at: 0.26, hit: false, value: '£20', ok: true, save: 0.36 }, { at: 0.64, hit: true, value: '£20', ok: false }],
    outcome: ['The old £20 is back until 30 s after its save', 'Old £20 back for 30 s'],
  },
  expiry: {
    commit: 0.16, skip: 0.64, expire: 0.74,
    cache: [{ from: 0, to: 0.74, label: '£20', ok: false, oldFrom: 0.16 }, { from: 0.94, to: 1, label: '', ok: true }],
    reads: [{ at: 0.32, hit: true, value: '£20', ok: false }, { at: 0.52, hit: true, value: '£20', ok: false }, { at: 0.86, hit: false, value: '£22', ok: true, save: 0.94 }],
    outcome: ['Readers see £20 until the copy expires', 'Old £20 until expiry'],
  },
  'late-save': {
    commit: 0.14, del: 0.40, skip: 0.80, expire: 0.90,
    cache: [{ from: 0.50, to: 0.90, label: '£20', ok: false }],
    reads: [{ at: 0.07, hit: false, value: '£20', ok: true, save: 0.50 }, { at: 0.66, hit: true, value: '£20', ok: false }],
    outcome: ['The late save serves £20 until 30 s after it lands', 'Late save: old £20 for 30 s'],
  },
};

function draw(t, variant, small) {
  const v = variants[variant] ?? variants['commit-first'];
  const now = t * D;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 170, X1 = small ? 416 : 730;
  const u = f => X0 + (X1 - X0) * f;
  const reveal = Math.min(1, Math.max(0, (now - 0.6) / 8));
  const show = f => reveal >= f;
  const clock = f => 0.6 + f * 8;
  const lanes = small
    ? { update: 70, db: 170, cache: 270, reads: 380, H: 470 }
    : { update: 60, db: 140, cache: 220, reads: 310, H: 380 };
  const names = [['update', 'Price change'], ['db', 'Database'], ['cache', 'Cache'], ['reads', 'Card reads']];
  const cut = f => u(Math.min(f, reveal));
  const above = lane => small ? lanes[lane] + 28 : lanes[lane] - 26; // value chips: above on desktop, below on a phone
  const cs = small ? 17 : 15; // chip text: larger on a phone, where the drawing is scaled down
  let lines = '', chips = '';
  for (const [k, name] of names) {
    lines += small ? text(X1, lanes[k] - 28, name, { size: 18, colour: '--muted', anchor: 'end' }) : text(X0 - 20, lanes[k] + 7, name, { size: 19, colour: '--muted', anchor: 'end' });
    lines += path(`M${X0} ${lanes[k]}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
  }
  if (!small) lines += text(X1, lanes.update - 30, 'time →', { size: 16, colour: '--muted', anchor: 'end' });
  // Database: £20, then £22 from the commit.
  lines += bar(u(0), cut(v.commit), lanes.db, '--db', 10, 0.45);
  if (reveal > v.commit) lines += bar(u(v.commit), cut(1), lanes.db, '--db', 10);
  chips += chip(u(0), above('db'), '£20', '--db', { size: cs, anchor: 'start' });
  if (show(v.commit)) {
    chips += chip(u(v.commit) + 6, above('db'), '£22', '--db', { size: cs, anchor: 'start' });
    chips += chip(u(v.commit), lanes.update, 'commit £22', '--c2', { size: cs });
    lines += path(`M${u(v.commit)} ${lanes.update + 15}V${lanes.db - 6}`, { colour: '--c2', width: 1.6 });
    lines += pulse(now, clock(v.commit), u(v.commit), lanes.db, '--db', 8);
  }
  if (v.del !== undefined && show(v.del)) {
    chips += chip(u(v.del), lanes.update, 'delete', '--c2', { size: cs });
    lines += path(`M${u(v.del)} ${lanes.update + 15}V${lanes.cache - 6}`, { colour: '--c2', width: 1.6, dash: '3 4' });
    lines += pulse(now, clock(v.del), u(v.del), lanes.cache, '--c2', 8);
  }
  // Cache contents: a copy is teal while it matches the database and coral once it does not.
  for (const seg of v.cache) {
    if (reveal <= seg.from) continue;
    const turn = seg.oldFrom ?? (seg.ok ? 1 : seg.from);
    if (seg.ok || turn > seg.from) lines += bar(u(seg.from), cut(Math.min(seg.to, turn)), lanes.cache, GOOD, 10);
    if (!seg.ok && reveal > turn) lines += bar(u(turn), cut(seg.to), lanes.cache, OLD, 10, 0.85);
    // The label takes the colour the copy had when it was saved.
    const savedGood = seg.ok || (seg.oldFrom !== undefined && seg.oldFrom > seg.from);
    if (seg.label) chips += chip(u(seg.from) + (seg.from ? 6 : 0), above('cache'), seg.label, savedGood ? GOOD : OLD, { size: cs, anchor: 'start' });
  }
  // Card reads: a hit touches the cache lane; a miss goes on to the database and saves.
  v.reads.forEach(r => {
    if (!show(r.at)) return;
    const x = u(r.at), colour = r.ok ? GOOD : OLD;
    lines += path(`M${x} ${lanes.reads - 15}V${r.hit ? lanes.cache + 6 : lanes.db + 6}`, { colour: '--c0', width: 1.6 });
    if (!r.hit) lines += `<circle cx="${x}" cy="${lanes.cache}" r="5" fill="var(--color-surface)" stroke="var(--miss)" stroke-width="1.6"/>`;
    chips += chip(x, lanes.reads, `${r.hit ? 'hit' : 'miss'} ${r.value}`, colour, { size: cs });
    lines += pulse(now, clock(r.at), x, r.hit ? lanes.cache : lanes.db, r.hit ? colour : '--db', 8);
    if (r.save !== undefined && show(r.save)) {
      const xs = u(r.save);
      lines += path(`M${x + 10} ${lanes.reads - 15}Q${(x + xs) / 2} ${lanes.reads - 30} ${xs} ${lanes.cache + 6}`, { colour: '--c0', width: 1.6, dash: '2 4' });
      lines += pulse(now, clock(r.save), xs, lanes.cache, colour, 8);
    }
  });
  if (v.expire !== undefined && show(v.expire)) {
    lines += pulse(now, clock(v.expire), u(v.expire), lanes.cache, '--muted', 8);
    chips += small ? text(u(v.expire) - 26, lanes.cache - 12, 'expires →', { size: 17, colour: '--muted', anchor: 'end' }) : text(u(v.expire), lanes.cache + 30, 'expires', { size: 15, colour: '--muted' });
  }
  // The break in time: the seconds before an expiry are not drawn to scale.
  if (v.skip !== undefined && show(v.skip)) {
    const x = u(v.skip);
    for (const k of ['update', 'db', 'cache', 'reads']) lines += `<rect x="${x - 5}" y="${lanes[k] - 8}" width="10" height="16" fill="var(--color-surface)"/>` + path(`M${x - 7} ${lanes[k] + 7}L${x - 1} ${lanes[k] - 7}M${x + 1} ${lanes[k] + 7}L${x + 7} ${lanes[k] - 7}`, { colour: '--muted', width: 1.2 });
    chips += text(x, lanes.update + (small ? 34 : -30), '30 s pass', { size: small ? 17 : 15, colour: '--muted' });
  }
  if (now >= 8.8) chips += text(W / 2, lanes.H - 14, v.outcome[small ? 1 : 0], { size: small ? 19 : 21, weight: 600 });
  // Chips go on top, so a connector passes behind a chip rather than through its text.
  return svg(lines + chips, small, W, lanes.H + 6);
}

const alts = {
  'commit-first': 'The database changes from £20 to £22. For a moment the cache still holds the £20 card, and a read in that moment is shown £20. The update then deletes the cached card. The next read misses, reads £22 from the database and saves it, and the read after that hits £22.',
  'delete-first': 'The update deletes the cached £20 card first. Before it commits, a read misses, reads the still-unchanged £20 from the database and saves it again. The commit then changes the database to £22, but a later read hits the saved £20 card, which stays until it expires 30 seconds after its save.',
  expiry: 'The database changes from £20 to £22 and nothing deletes the cached card. Reads keep hitting the £20 card until it expires 30 seconds after it was saved. The next read misses, reads £22 and saves it.',
  'late-save': 'The cache is empty. A read misses and fetches £20 from the database just before the price changes. The commit to £22 and the delete both happen while that read is still building its card, so the delete finds nothing to remove. The read then saves its £20 card, and later reads hit that old £20 until it expires 30 seconds after the late save.',
};

export const change = makeScene({
  title: 'When the price changes',
  duration: D * 1000,
  defaultVariant: 'commit-first',
  actions: [{ value: 'commit-first', label: 'Commit, then delete' }, { value: 'delete-first', label: 'Delete, then commit' }, { value: 'expiry', label: 'Expiry only' }, { value: 'late-save', label: 'A late save' }],
  draw,
  alt: 'Timeline lanes for the price change, the database, the cache and card reads.',
  altFor: v => alts[v] ?? alts['commit-first'],
  textAlternative: `Commit, then delete: ${alts['commit-first']} Delete, then commit: ${alts['delete-first']} Expiry only: ${alts.expiry} A late save: ${alts['late-save']}`,
  caption: 'Four ways the old £20 card can end, or come back. Teal marks a copy that matches the database; coral marks one that no longer does.',
});
