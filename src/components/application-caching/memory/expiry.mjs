// Figure 5: an expiry time is a latest use, not a reserved stay. Invented times for P7,
// written with EX 30 at 12:00:00; in one history it is evicted at 12:00:10 for space.
import { axis, chip, disc, ease, makeScene, path, phase, pulse, svg, text } from './ink.mjs';

const END = 36;
function draw(t, _v, small) {
  const W = small ? 440 : 760, H = small ? 540 : 460;
  const X0 = small ? 52 : 70, X1 = small ? 410 : 720, x = sec => X0 + (X1 - X0) * sec / END;
  const now = ease(phase(t, 0.03, 0.92)) * END;
  const bar = (a, b, y, colour, dash = false) => {
    const e = Math.min(b, now);
    if (e <= a) return '';
    return dash ? path(`M${x(a)} ${y}H${x(e)}`, { colour, width: 6, dash: '3 6' }) : `<rect x="${x(a).toFixed(1)}" y="${y - 7}" width="${(x(e) - x(a)).toFixed(1)}" height="14" rx="7" fill="var(${colour})"/>`;
  };
  let s = '';
  const rows = small ? [110, 300] : [100, 250];
  // History one: evicted at 10 s, missed at 12 s, refilled with a new lifetime.
  let y = rows[0];
  s += text(X0, y - 40, 'The cache needs room', { size: 19, weight: 600, anchor: 'start' });
  s += bar(0, 10, y, '--c0');
  s += bar(10, 30, y, '--line', true);
  if (now >= 10) {
    s += path(`M${x(10) - 8} ${y - 8}l16 16M${x(10) + 8} ${y - 8}l-16 16`, { colour: '--miss', width: 2.6 });
    s += text(x(10), y + 38, 'evicted', { size: 17, weight: 600, colour: '--miss' });
  }
  if (now >= 12) {
    s += disc(x(12), y - 24, '--c0', 8) + pulse(now / END, 12 / END, x(12), y - 24, '--miss', 9, 0.06);
    s += text(x(12) + 14, y - 18, 'request: miss', { size: 17, weight: 600, colour: '--miss', anchor: 'start' });
  }
  s += bar(12.4, END, y, '--c0');
  if (now >= 20) s += text(x(small ? 21 : 24), y + 38, 'refilled, new 30 s', { size: 17, colour: '--muted' });
  if (now >= 30) s += text(x(30), y - 18, 'old expiry', { size: 16, colour: '--muted' });
  // History two: no pressure; hit at 12 s, unusable from 30 s, removed later.
  y = rows[1];
  s += text(X0, y - 40, 'No pressure', { size: 19, weight: 600, anchor: 'start' });
  s += bar(0, 30, y, '--c0');
  if (now >= 12) {
    s += disc(x(12), y - 24, '--c0', 8) + pulse(now / END, 12 / END, x(12), y - 24, '--cache', 9, 0.06);
    s += text(x(12) + 14, y - 18, 'request: hit', { size: 17, weight: 600, colour: '--cache', anchor: 'start' });
  }
  if (now >= 30) {
    s += path(`M${x(30)} ${y - 14}V${y + 14}`, { colour: '--ink', width: 2.4 });
    s += text(x(30), y + 38, 'expires', { size: 17, weight: 600 });
  }
  s += bar(30, 33.5, y, '--muted', true);
  if (now >= 33.5) s += text(x(33.5), y + 66, 'memory freed when Redis removes the key', { size: 16, colour: '--muted', anchor: 'end' });
  const ay = rows[1] + (small ? 110 : 100);
  s += axis(X0, X1, ay, [0, 10, 20, 30], x, v => (v ? `:${v}` : '12:00:00'), { size: 17 });
  if (now >= 30.5) s += chip(W / 2, H - 24, 'evicted_keys and expired_keys tell them apart', '--ink', { size: small ? 16 : 19 });
  return svg(s, small, W, H);
}

export const expiry = makeScene({
  title: 'Expiry and eviction',
  duration: 8000,
  draw,
  alt: 'Two histories of the mug’s card, written at 12:00:00 with a 30-second expiry. In the first, the cache needs room and evicts it at 12:00:10, so a request at 12:00:12 misses and refills it with a new 30-second lifetime. In the second, nothing needs the room: the request at 12:00:12 hits, the copy becomes unusable at 12:00:30, and its memory is freed only when Redis later removes the key.',
  textAlternative: 'P7 is written at 12:00:00 with a 30-second expiry. If the cache needs room, it can evict the copy at 12:00:10; a request at 12:00:12 then misses and the application refills it, starting a new lifetime. Redis counts this in evicted_keys. If nothing needs the room, the request at 12:00:12 hits, and the copy may no longer be returned after 12:00:30. Redis counts that in expired_keys. The expired key keeps its memory until a lookup or Redis’s background sampling removes it.',
  caption: 'Two invented histories of the mug’s card, written with a 30-second expiry at 12:00:00. Eviction can end its use early; expiry ends it on time, and the memory is reclaimed later.',
});
