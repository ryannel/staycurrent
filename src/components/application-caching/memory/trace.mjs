// The hand-sized trace, stepped through under three policies. A data-register drawing:
// the requests in order, the four places in the cache with their counts, and the tally.
import { chip, chipWidth, path, svg, text } from '../bounce/ink.mjs';
import { BUILD_MS, trace, traceReplay } from './model.mjs';

export const POLICY_LABELS = { lru: 'Least recently used', lfu: 'Least frequently used', admit: 'Admission filter' };
export const states = Object.fromEntries(Object.keys(POLICY_LABELS).map(p => [p, traceReplay(p)]));
const phaseOf = i => trace.requests[i].phase;

export function draw(policy, step, small) {
  const list = states[policy], s = list[step];
  const W = small ? 440 : 760, H = small ? 480 : 410;
  let marks = '', labels = '';
  // The requests, in order; the current one is underlined.
  const perRow = small ? 7 : 14, rx0 = small ? 22 : 24, cw = small ? 57 : 52, ry0 = small ? 64 : 70, rowGap = small ? 62 : 0;
  labels += text(rx0, ry0 - 40, 'Requests, in order', { size: 15, colour: '--muted', anchor: 'start' });
  trace.requests.forEach((r, i) => {
    const x = rx0 + (i % perRow) * cw + cw / 2, y = ry0 + Math.floor(i / perRow) * rowGap;
    const done = i < step, current = i === step - 1;
    const outcome = done ? list[i + 1].outcome : null;
    const colour = outcome === 'hit' ? '--cache' : outcome ? '--miss' : '--line';
    labels += text(x, y + 6, r.key, { size: small ? 14 : 14, colour: done ? '--ink' : '--muted', weight: current ? 700 : 400 });
    if (done) marks += path(`M${x - 20} ${y + 16}H${x + 20}`, { colour, width: current ? 3.2 : 2 });
  });
  // Phase marks under the requests (desktop only; the phone states the phase in text).
  if (!small) {
    let start = 0;
    trace.requests.forEach((r, i) => {
      if (i + 1 < trace.requests.length && trace.requests[i + 1].phase === r.phase) return;
      const xa = rx0 + start * cw + 6, xb = rx0 + (i + 1) * cw - 6;
      marks += path(`M${xa} ${ry0 + 30}V${ry0 + 36}H${xb}V${ry0 + 30}`, { colour: '--line', width: 1.2 });
      labels += text((xa + xb) / 2, ry0 + 56, r.phase, { size: 14, colour: '--muted' });
      start = i + 1;
    });
  }
  // The four places, least recent on the left.
  const sy = small ? 230 : 216, sx0 = small ? 22 : 24, sw = small ? 99 : 130, sg = small ? 0 : 14;
  labels += text(sx0, sy - 44, policy === 'lfu' ? 'The cache: count of uses while kept' : policy === 'admit' ? 'The cache: requests counted so far' : 'The cache, least recently used first', { size: 15, colour: '--muted', anchor: 'start' });
  s.slots.forEach((slot, i) => {
    const x = sx0 + i * (sw + sg);
    const fresh = step > 0 && s.req.key === slot.key;
    marks += `<rect x="${x}" y="${sy - 26}" width="${sw - 8}" height="52" rx="8" fill="var(--color-surface)" stroke="var(${fresh ? '--cache' : '--line'})" stroke-width="${fresh ? 2.4 : 1.4}"/>`;
    labels += text(x + (sw - 8) / 2, sy + 2, slot.key, { size: small ? 16 : 18, weight: 600, colour: '--ink' });
    if (policy !== 'lru') labels += text(x + (sw - 8) / 2, sy + 21, `${slot.count}`, { size: 14, colour: '--muted' });
  });
  // Outcome of this step.
  if (step > 0) {
    const oy = sy + 62;
    const outcome = s.outcome === 'hit' ? `${s.req.key}: hit` : s.outcome === 'built, not kept' ? `${s.req.key}: built, not kept` : `${s.req.key}: built, ${s.evicted} evicted`;
    labels += chip(sx0, oy, outcome, s.outcome === 'hit' ? '--cache' : '--miss', { anchor: 'start', size: 15 });
    // The filter's decision: the newcomer's count against the card LRU would evict.
    if (policy === 'admit' && s.outcome !== 'hit') {
      const victim = list[step - 1].slots[0].key;
      const verdict = s.outcome === 'built, not kept' ? 'not more, so not kept' : 'more, so it gets in';
      labels += text(sx0, oy + 36, `count ${s.seen[s.req.key]} against the ${victim}’s ${s.seen[victim]}: ${verdict}`, { size: 15, colour: '--muted', anchor: 'start' });
    }
  }
  // The tally.
  const ty = small ? sy + 130 : sy + 128;
  labels += text(sx0, ty, `hits ${s.hits}`, { size: 18, anchor: 'start', weight: 600 });
  labels += text(sx0 + (small ? 110 : 130), ty, `builds ${s.builds}`, { size: 18, anchor: 'start', weight: 600 });
  labels += small ? text(sx0, ty + 32, `${s.builds * BUILD_MS} ms of database work`, { size: 17, anchor: 'start', colour: '--muted' }) : text(sx0 + 290, ty, `${s.builds * BUILD_MS} ms of database work`, { size: 18, anchor: 'start', colour: '--muted' });
  return svg(marks + labels, small, W, H);
}

const order = { lru: 'least recently used', lfu: 'lowest count', admit: 'least recently used' };
export function explain(policy, step) {
  const list = states[policy], s = list[step];
  if (step === 0) return {
    lru: 'The cache has four places, all full: the mug, spoon and bowl are this minute’s favourites and the plate was asked for once. Least recently used evicts whichever has gone longest without a request.',
    lfu: 'The same four products, each with a count of its uses. Least frequently used evicts the lowest count, and a newcomer starts at one.',
    admit: 'The same four products, with the requests each has had so far: mug 3, spoon 2, bowl 2, plate 1. The filter counts every request it sees, kept or not, lets a newcomer in only if its count beats the count of the entry it would replace, and every so often halves all its counts.',
  }[policy];
  const i = step - 1, req = s.req, phase = phaseOf(i);
  const halving = s.halved ? ` First the filter halves every count, as it does every so often: the old favourites drop to ${s.seen.mug}, ${s.seen.spoon} and ${s.seen.bowl}, the plate to ${s.seen.plate}.` : '';
  const lead = `${step}. ${phase}: ${req.key}.${halving}`;
  if (s.outcome === 'hit') return `${lead} It is in the cache: a hit, and no database work.`;
  if (s.outcome === 'built, not kept') {
    const victim = list[step - 1].slots[0];
    return `${lead} A miss, so the card is built (${BUILD_MS} ms). Its count is ${s.seen[req.key]}, not more than the ${victim.key}’s ${s.seen[victim.key]}, so it is sent to the customer but not kept.`;
  }
  const extra = {
    lru: req.phase === 'The export' ? ` The export will never ask for it again, but it is now the most recent entry.` : req.phase === 'Favourites return' ? ' A favourite pushed out by the export, built again, and it pushes out another.' : '',
    lfu: req.phase === 'Fashion moves' && step > 9 ? ' The old favourites keep their high counts, so the two new products keep evicting each other.' : '',
    admit: req.key === 'teapot' ? ` Its count, ${s.seen.teapot}, beats the plate’s ${s.seen.plate} now that the old counts have faded.` : req.key === 'plate' ? ` At ${s.seen.plate} its count finally beats the ${s.evicted}’s.` : '',
  }[policy];
  return `${lead} A miss, so the card is built (${BUILD_MS} ms) and kept; the ${s.evicted}, the ${order[policy]}, is evicted.${extra}`;
}
export const summary = Object.fromEntries(Object.entries(states).map(([p, l]) => [p, l.at(-1)]));
