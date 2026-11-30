// Figure 2: which cards earn the room at the shop's scale, and what each budget costs the source.
// Calculated from the example record's invented model (evidence/cache-memory/scale-model.py):
// 50,000 cards, Zipf exponent 1, 20,000 requests a second, Poisson arrivals, insertion TTL,
// one fill per miss. A card with rate λ and TTL T is resident λT/(1+λT) of the time and hits
// that fraction of its requests. "Room for N" keeps exactly the N most requested cards (ideal).
// LRU values are exact-LRU simulations of the same model (scale-model.txt), not Redis runs.
import { axis, chip, ease, fmt, makeScene, path, phase, svg, text } from './ink.mjs';

const N = 50000, RATE = 20000, CARD_BYTES = 1172, ALLOWANCE = 2000;
let H = 0; for (let k = 1; k <= N; k++) H += 1 / k;
const rate = k => RATE / (k * H);

export function model(ttl, keep = N) {
  let hits = 0, fills = 0, resident = 0;
  for (let k = 1; k <= N; k++) {
    const l = rate(k);
    if (k <= keep) { const p = l * ttl / (1 + l * ttl); hits += l * p; fills += l * (1 - p); resident += p; }
    else fills += l;
  }
  return { hit: hits / RATE, fills, resident };
}

const ranks = [0, 1, 3, 10, 30, 100, 200, 400, 700];
for (let r = 1000; r <= N; r += 500) ranks.push(r);
function curves(ttl, keep) {
  const req = [], served = [];
  let a = 0, b = 0, k = 0;
  for (const r of ranks) {
    while (k < r) { k++; const l = rate(k); a += l; if (k <= keep) b += l * (l * ttl / (1 + l * ttl)); }
    req.push(a / RATE); served.push(b / RATE);
  }
  return { req, served };
}

const variants = {
  all30: { label: 'Room for every card', ttl: 30, keep: N },
  all10: { label: 'Expiry 10 s', ttl: 10, keep: N },
  top20000: { label: 'Shared: room for 20,000', ttl: 30, keep: 20000, lru: { hit: 0.880, fills: 2410 } },
  top5000: { label: 'Shared: room for 5,000', ttl: 30, keep: 5000, lru: { hit: 0.721, fills: 5588 } },
};
for (const v of Object.values(variants)) Object.assign(v, model(v.ttl, v.keep), curves(v.ttl, v.keep));
const pct = f => `${(f * 100).toFixed(f > 0.995 ? 0 : 0)}%`;
const mib = cards => `${(cards * CARD_BYTES / 2 ** 20).toFixed(cards < 10000 ? 1 : 0)} MiB`;

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.all30;
  const W = small ? 440 : 760, Hh = small ? 670 : 550;
  const X0 = small ? 64 : 92, X1 = small ? 410 : 720, Y0 = small ? 300 : 290, Y1 = small ? 70 : 56;
  const x = r => X0 + (X1 - X0) * r / N, y = f => Y0 - (Y0 - Y1) * f;
  const grow = ease(phase(t, 0.05, 0.7)), shown = N * grow;
  let s = '';
  s += path(`M${X0} ${y(0.5)}H${X1}`, { colour: '--line', width: 1 });
  s += path(`M${X0} ${y(1)}H${X1}`, { colour: '--line', width: 1 });
  for (const f of [0.5, 1]) s += text(X0 - 10, y(f) + 6, `${f * 100}%`, { size: 17, colour: '--muted', anchor: 'end' });
  s += text(X0 - 10, Y0 + 6, '0', { size: 17, colour: '--muted', anchor: 'end' });
  s += text(X0 - (small ? 54 : 82), Y1 - 26, 'Share of card requests', { size: 19, colour: '--muted', anchor: 'start' });
  s += axis(X0, X1, Y0, small ? [0, 25000, 50000] : [0, 10000, 20000, 30000, 40000, 50000], x, r => fmt(r), { size: 17 });
  s += text((X0 + X1) / 2, Y0 + 56, 'Cards ranked by popularity', { size: 18, colour: '--muted' });
  if (v.keep < N) {
    s += path(`M${x(v.keep)} ${Y1 - 8}V${Y0}`, { colour: '--ink', width: 1.4, dash: '6 6' });
    s += text(x(v.keep) + 8, Y0 - 14, `room for ${fmt(v.keep)}`, { size: 18, anchor: 'start' });
  }
  const line = arr => {
    let d = '';
    ranks.forEach((r, i) => { if (r <= shown) d += `${d ? 'L' : 'M'}${x(r).toFixed(1)} ${y(arr[i]).toFixed(1)}`; });
    return d;
  };
  s += path(line(v.req), { colour: '--ink', width: 2 });
  s += path(line(v.served), { colour: '--cache', width: 3 });
  const labelAt = small ? 13000 : 9000;
  if (shown >= labelAt) {
    const i = ranks.findIndex(r => r >= labelAt);
    s += text(x(labelAt) + 10, y(v.req[i]) - 24, 'all requests', { size: 18, anchor: 'start' });
    s += text(x(labelAt) + 10, y(v.served[i]) + 28, 'served from the cache', { size: 18, weight: 600, colour: '--cache', anchor: 'start' });
  }
  // Misses by cause: requests for cards the cache has no room for, and requests for kept cards
  // whose copy expired before they came back. Only the first kind responds to more memory.
  const cause = phase(t, 0.7, 0.8);
  if (cause > 0) {
    const ki = ranks.indexOf(Math.min(v.keep, N)), end = v.served.at(-1), kept = v.req[ki];
    const area = (from, to, lower) => {
      const idx = ranks.map((r, i) => i).filter(i => ranks[i] >= from && ranks[i] <= to);
      return 'M' + idx.map(i => `${x(ranks[i]).toFixed(1)} ${y(v.req[i]).toFixed(1)}`).join('L')
        + 'L' + idx.reverse().map(i => `${x(ranks[i]).toFixed(1)} ${y(lower(i)).toFixed(1)}`).join('L') + 'Z';
    };
    s += `<g opacity="${cause.toFixed(2)}">`;
    s += `<path d="${area(0, v.keep, i => v.served[i])}" fill="var(--miss)" opacity="0.14"/>`;
    if (v.keep < N) s += `<path d="${area(v.keep, N, () => end)}" fill="var(--miss)" opacity="0.4"/>`;
    // The miss bar at the right edge, split by cause.
    const bx = X1 + 6;
    const seg = (y0, y1, op) => `<rect x="${bx}" y="${y0.toFixed(1)}" width="10" height="${(y1 - y0).toFixed(1)}" fill="var(--miss)" fill-opacity="${op}" stroke="var(--miss)" stroke-width="1.6"/>`;
    if (kept < 0.9995) s += seg(y(1), y(kept), 0.4);
    s += seg(y(kept), y(end), 0.14);
    // The key, in the empty space below the curves.
    const kx = small ? 112 : 420, ky = small ? 204 : 196, ks = small ? 16 : 17;
    const sw = (yy, op) => `<rect x="${kx}" y="${yy - 13}" width="16" height="16" rx="3" fill="var(--miss)" fill-opacity="${op}" stroke="var(--miss)" stroke-width="1.6"/>`;
    const p0 = n => `${Math.round(n * 100)}%`;
    s += text(kx, ky, `${pct(1 - end)} of requests miss`, { size: 18, weight: 600, colour: '--miss', anchor: 'start' });
    s += sw(ky + 28, 0.4) + text(kx + 24, ky + 28, `${p0(1 - kept)} no room in the cache`, { size: ks, anchor: 'start' });
    s += sw(ky + 54, 0.14) + text(kx + 24, ky + 54, `${p0(kept - end)} expired before next request`, { size: ks, anchor: 'start' });
    s += '</g>';
  }
  // Readouts: hit ratio, fills against the allowance, memory held.
  const show = ease(phase(t, 0.74, 0.86));
  if (show > 0) {
    const top = small ? 400 : 390;
    s += `<g opacity="${show.toFixed(2)}">`;
    s += chip(small ? 24 : 40, top, `${(v.hit * 100).toFixed(1)}% hits`, '--cache', { anchor: 'start', size: 20 });
    s += chip(small ? 24 : 40, top + 52, v.keep < N ? `${mib(v.keep)} for ${fmt(v.keep)} cards` : `≈ ${fmt(Math.round(v.resident / 100) * 100)} resident · ${mib(v.resident)}`, '--ink', { anchor: 'start', size: 18 });
    const F0 = small ? 24 : 330, F1 = small ? 410 : 720, fy = small ? top + 130 : top + 18, MAXF = 6000;
    const fx = f => F0 + (F1 - F0) * f / MAXF;
    s += text(F0, fy - 34, 'Card fills a second', { size: 18, colour: '--muted', anchor: 'start' });
    s += `<rect x="${F0}" y="${fy - 9}" width="${(fx(v.fills) - F0).toFixed(1)}" height="18" rx="9" fill="var(${v.fills > ALLOWANCE ? '--miss' : '--cache'})"/>`;
    s += text(Math.min(fx(v.fills) + 10, F1 - 4), fy + 6, fmt(Math.round(v.fills / 10) * 10), { size: 19, weight: 600, anchor: fx(v.fills) + 70 > F1 ? 'end' : 'start' });
    s += path(`M${fx(ALLOWANCE)} ${fy - 20}V${fy + 22}`, { colour: '--ink', width: 1.6, dash: '4 4' });
    s += text(fx(ALLOWANCE), fy + 46, 'card-fill allowance 2,000', { size: 17, colour: '--muted' });
    if (v.lru) {
      const ly = fy + 82;
      s += `<rect x="${F0}" y="${ly - 7}" width="${(fx(v.lru.fills) - F0).toFixed(1)}" height="14" rx="7" fill="none" stroke="var(--miss)" stroke-width="1.6" stroke-dasharray="5 4"/>`;
      s += text(F0, ly + 34, `LRU, simulated: ${(v.lru.hit * 100).toFixed(0)}% hits, ${fmt(Math.round(v.lru.fills / 10) * 10)} fills`, { size: 17, colour: '--muted', anchor: 'start' });
    }
    s += '</g>';
  }
  return svg(s, small, W, Hh);
}

const alt = {
  all30: 'With room for every card and a 30-second expiry, about 94% of card requests hit and about 1,170 fills a second reach the source, under the 2,000 allowance. About 35,000 cards are resident, about 39 MiB. None of the misses are for want of room: they come from the tail of the catalogue, whose copies expire before their next request.',
  all10: 'With room for every card but a 10-second expiry, about 88% of requests hit and fills rise to about 2,370 a second, above the 2,000 allowance. Every miss still follows an expiry. About 23,700 cards are resident, about 26 MiB.',
  top20000: 'Keeping only the 20,000 most requested cards gives about 89% hits and about 2,170 fills a second even with a perfect policy, just above the allowance. About 8% of requests miss because the cache has no room for their card, and about 3% because the copy expired. Simulated LRU gives 88% and about 2,410 fills.',
  top5000: 'Keeping only the 5,000 most requested cards gives about 79% hits and about 4,200 fills a second with a perfect policy, twice the 2,000 allowance. About 20% of requests miss for want of room and about 1% after expiry. Simulated LRU gives 72% and about 5,590 fills.',
};

export const scale = makeScene({
  title: 'Which cards earn the room',
  duration: 6500,
  defaultVariant: 'all30',
  actions: Object.entries(variants).map(([value, v]) => ({ value, label: v.label })),
  draw,
  alt: alt.all30,
  altFor: v => alt[v] ?? alt.all30,
  textAlternative: 'Cards are ranked by popularity. The 1,000 most requested receive about two thirds of requests and the top 5,000 about four fifths. With room for every card and a 30-second expiry, 94.1% of requests hit, 1,172 fills a second reach the source and about 35,150 cards are resident on average (about 39 MiB at 1,172 bytes a card). A 10-second expiry gives 88.2% and 2,365 fills, with about 23,650 resident. Keeping exactly the top 20,000 cards gives 89.1% and 2,173 fills; LRU with room for 20,000 gives 88.0% and 2,410 in simulation. Keeping exactly the top 5,000 gives 79.0% and 4,200 fills; LRU gives 72.1% and 5,588. Misses are split by cause: with room for every card, all of them follow an expiry; with room for 20,000, about 8% of requests miss for want of room and 3% after expiry; with room for 5,000, about 20% and 1%. The card-fill allowance is 2,000 a second.',
  caption: 'Calculated for the shop at peak: 50,000 cards with Zipf-like popularity, 20,000 requests a second and a 30-second expiry unless a tab changes it. The allowance is the 2,000 card fills a second the shop lets reach its database. The shared tabs give the cards a smaller share of memory and keep exactly the most requested cards in it; LRU results are simulated.',
});
