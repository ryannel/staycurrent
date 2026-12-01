// Figure 6: access context. The audience is a key part, worked out on the server from
// the signed-in account. Three variants: the audience from the session (each reader
// gets their own audience's card), from the address (a public visitor adds
// ?audience=trade and is served the trade price), and personal data saved in the
// public card (the next visitor is greeted as Alice).
import { app, cache, chip, curve, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const D = 10;
const story = {
  session: {
    top: { label: 'Trade buyer', ask: 'mug', key: '…:trade', answer: '£16', good: true, note: 'signed in: trade' },
    bottom: { label: 'Public visitor', ask: 'mug?audience=trade', key: '…:public', answer: '£20', good: true, note: 'not signed in' },
    entries: [['…:public', '£20'], ['…:trade', '£16']],
    outcome: ['Each audience gets its own card', 'the address cannot choose the audience', '--cache'],
  },
  address: {
    top: { label: 'Trade buyer', ask: 'mug?audience=trade', key: '…:trade', answer: '£16', good: true, note: 'signed in: trade' },
    bottom: { label: 'Public visitor', ask: 'mug?audience=trade', key: '…:trade', answer: '£16', good: false, note: 'not signed in' },
    entries: [['…:public', '£20'], ['…:trade', '£16']],
    outcome: ['A hit, and no permission check', 'the public visitor sees the trade price', '--miss'],
  },
  personal: {
    top: { label: 'Alice', ask: 'mug', key: '…:public', answer: 'Hi Alice, £20', good: true, note: 'signed in', fills: true },
    bottom: { label: 'Bob', ask: 'mug', key: '…:public', answer: 'Hi Alice, £20', good: false, note: 'signed in' },
    entries: [['…:public', 'Hi Alice, £20']],
    outcome: ['Bob is greeted as Alice', 'personal data saved under a shared key', '--miss'],
  },
};

function draw(t, variant, small) {
  const v = story[variant] ?? story.session;
  const now = t * D;
  const W = small ? 440 : 760, H = small ? 600 : 470;
  const A = small ? [78, 96] : [86, 110], B = small ? [78, 356] : [86, 330];
  const S = small ? [180, 226] : [330, 220], C = small ? [348, 226] : [590, 220];
  let s = curve(A, S, -10) + curve(B, S, 10) + curve(S, C, -20);
  s += app(...A, v.top.label) + app(...B, v.bottom.label) + server(...S, 'Server');
  s += text(A[0], A[1] + 82, v.top.note, { size: 16, colour: '--muted' });
  s += text(B[0], B[1] + 82, v.bottom.note, { size: 16, colour: '--muted' });
  const R = small ? 0 : 110;
  if (!small) s += cache(...C, { r: R, filled: true, label: '' }) + text(C[0], C[1] - R - 14, 'Cache', { size: 19 });
  else s += text(C[0], C[1] - 112, 'Cache', { size: 19 });
  // Entries in the cache: the personal variant's entry appears only once Alice's fill saves it.
  const entryY = (i, n) => C[1] + (i - (n - 1) / 2) * (small ? 44 : 40);
  v.entries.forEach(([k, val], i) => {
    if (v.top.fills && now < 3.6) return;
    const y = entryY(i, v.entries.length);
    const bad = variant === 'personal';
    if (small) s += chip(W - 12, y, `${k} ${val}`, bad ? '--miss' : '--cache', { anchor: 'end', size: 14 });
    else s += chip(...[C[0], y], `${k} ${val}`, bad ? '--miss' : '--cache', { size: 15 });
  });
  const reqs = [[v.top, A, 0.6], [v.bottom, B, 4.8]];
  for (const [r, P, a] of reqs) {
    const bend = P === A ? -10 : 10;
    s += travel(now, a, a + 1, P, S, r.ask, '--c1', { bend, size: 14 });
    s += travel(now, a + 1.2, a + 2.2, S, [small ? 232 : C[0] - 130, C[1]], r.key, '--c1', { bend: -20, size: 14 });
    s += pulse(now, a + 2.2, small ? C[0] : C[0], C[1], r.good ? '--cache' : '--miss', small ? 40 : 60);
    s += travel(now, a + 2.4, a + 3.3, [small ? 232 : C[0] - 130, C[1]], P, r.answer, r.good ? '--cache' : '--miss', { bend: P === A ? -30 : 30, size: 14 });
    if (now >= a + 3.3) {
      const y = P[1] + (small ? 118 : 116);
      s += chip(small ? 16 : 24, y, r.answer, r.good ? '--cache' : '--miss', { anchor: 'start', size: 15 });
      s += pulse(now, a + 3.3, ...P, r.good ? '--cache' : '--miss', 30);
    }
  }
  if (now >= 8.6) {
    const [big, sub, colour] = v.outcome;
    s += text(W / 2, H - 46, big, { size: small ? 19 : 21, weight: 600, colour });
    s += text(W / 2, H - 18, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, W, H);
}

const alts = {
  session: 'A trade buyer, signed in to a trade account, asks for the mug. The server takes the audience from the account, looks up the key ending trade and returns £16. A public visitor who is not signed in asks for mug?audience=trade. The server ignores the parameter, takes the audience public from the session, looks up the key ending public and returns £20.',
  address: 'Here the server takes the audience from the address. The trade buyer gets £16, as before. The public visitor adds audience=trade to the address, the server builds the trade key, the lookup hits and the visitor is shown the trade price, £16. The cache checked nothing: it did exactly what the key asked.',
  personal: 'Alice is signed in. Her card is built with a greeting, Hello Alice, and saved under the public key. Bob opens the mug’s page next, his lookup of the public key hits, and he is shown Alice’s greeting.',
};

export const audience = makeScene({
  title: 'Audiences and permission',
  duration: D * 1000,
  defaultVariant: 'session',
  actions: [{ value: 'session', label: 'Audience from the session' }, { value: 'address', label: 'Audience from the address' }, { value: 'personal', label: 'Greeting in a shared card' }],
  draw,
  alt: alts.session,
  altFor: v => alts[v] ?? alts.session,
  textAlternative: `${alts.session} ${alts.address} ${alts.personal}`,
  caption: 'The key gives each audience its own card, but only the server’s check of the signed-in account decides who is in which audience. Keys are shortened to their last part.',
});
