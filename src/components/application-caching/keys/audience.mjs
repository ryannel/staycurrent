// Figure 8: access context. The audience is a key part, worked out on the server from
// the signed-in account. Three variants: the audience from the session (each reader
// gets their own audience's card), from the address (a public visitor adds
// ?audience=trade and is served the trade price), and personal data saved in the
// public card (the next visitor is greeted as Alice). Each person's request and answer
// stay on screen, and the server names where it took the audience from, so the
// settled frame shows the cause as well as the outcome.
import { app, cache, chip, chipWidth, curve, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { entry, entryHead, entryKeyAt, entryValueAt } from './kit.mjs';

const D = 10;
const story = {
  session: {
    top: { label: 'Trade buyer', ask: 'mug', key: '…:trade', answer: '£16', good: true, note: 'signed in: trade' },
    bottom: { label: 'Public visitor', ask: 'mug?audience=trade', key: '…:public', answer: '£20', good: true, note: 'not signed in' },
    entries: [['…:public', '£20'], ['…:trade', '£16']],
    from: 'audience from the session',
    outcome: ['Each audience gets its own card', 'the address cannot choose the audience', '--cache'],
  },
  address: {
    top: { label: 'Trade buyer', ask: 'mug?audience=trade', key: '…:trade', answer: '£16', good: true, note: 'signed in: trade' },
    bottom: { label: 'Public visitor', ask: 'mug?audience=trade', key: '…:trade', answer: '£16', good: false, note: 'not signed in' },
    entries: [['…:public', '£20'], ['…:trade', '£16']],
    from: 'audience from the address',
    outcome: ['A hit, and no permission check', 'the public visitor sees the trade price', '--miss'],
  },
  personal: {
    top: { label: 'Alice', ask: 'mug', key: '…:public', answer: 'Hi Alice, £20', good: true, note: 'signed in', fills: true },
    bottom: { label: 'Bob', ask: 'mug', key: '…:public', answer: 'Hi Alice, £20', good: false, note: 'signed in' },
    entries: [['…:public', 'Hi Alice, £20']],
    from: 'audience from the session',
    outcome: ['Bob is greeted as Alice', 'personal data saved under a shared key', '--miss'],
  },
};

function layout(small) {
  if (small) {
    return {
      W: 440, H: 740, size: 17,
      A: [80, 70], B: [80, 380], S: [330, 268], C: [384, 112],
      split: 250, headY: 566, rowY: i => 602 + i * 42,
    };
  }
  return {
    W: 760, H: 560, size: 15,
    A: [86, 90], B: [86, 330], S: [430, 210], C: [610, 210],
    split: 620, headY: 300, rowY: i => 338 + i * 44,
  };
}

function draw(t, variant, small) {
  const v = story[variant] ?? story.session;
  const now = t * D;
  const L = layout(small);
  const { A, B, S, C, size } = L;
  let s = curve([A[0] + 30, A[1] + 10], [S[0] - 32, S[1] - 6], -10) + curve([B[0] + 30, B[1] - 10], [S[0] - 32, S[1] + 6], 10) + curve([S[0] + 32, S[1]], [C[0] - 37, C[1]], small ? -20 : 0);
  s += app(...A, v.top.label) + app(...B, v.bottom.label) + server(...S, 'Server');
  s += text(S[0], S[1] + 84, v.from, { size: 16, colour: variant === 'address' ? '--miss' : '--muted' });
  s += text(A[0] - (small ? 44 : 60), A[1] + 82, v.top.note, { size: 16, colour: '--muted', anchor: 'start' });
  s += text(B[0] - (small ? 44 : 60), B[1] + 82, v.bottom.note, { size: 16, colour: '--muted', anchor: 'start' });
  s += cache(...C, { filled: true, label: '' }) + text(C[0], C[1] - 52, 'Cache', { size: small ? 17 : 19 });
  // The ring's entries, listed below it as key and value cells.
  s += curve([C[0], C[1] + 40], small ? [C[0], L.headY - 22] : [L.split, L.headY - 20], 0) + entryHead(L.split, L.headY, 16);
  const rowOf = key => Math.max(0, v.entries.findIndex(([k]) => k === key));
  v.entries.forEach(([k, val], i) => {
    if (v.top.fills && now < 3.6) return;
    s += entry(L.split, L.rowY(i), k, val, '--cache', { size, valueColour: variant === 'personal' ? '--miss' : '--cache' });
  });
  const reqs = [[v.top, A, 0.6], [v.bottom, B, 4.8]];
  for (const [r, P, a] of reqs) {
    const colour = r.good ? '--cache' : '--miss';
    const y = L.rowY(rowOf(r.key));
    const askY = P[1] + 116, askW = chipWidth(r.ask, size);
    s += travel(now, a, a + 1, P, S, r.ask, '--c1', { size });
    s += travel(now, a + 1.1, a + 2.1, S, entryKeyAt(L.split, y, r.key, size), r.key, '--c1', { size });
    if (r.fills) {
      // A miss: the server builds the card, saves it under the shared key and answers.
      s += pulse(now, a + 2.1, ...C, '--muted', 37);
      if (now >= a + 2.1 && now < a + 3.0) s += text(L.split - 6, y + 6, 'miss', { size: 16, colour: '--muted', anchor: 'end' });
      s += travel(now, a + 2.2, a + 3.0, S, entryValueAt(L.split, y, r.answer, size), r.answer, '--miss', { size });
      s += travel(now, a + 2.3, a + 3.3, S, [P[0] + 40, P[1] + 40], r.answer, colour, { size });
    } else {
      s += pulse(now, a + 2.1, ...entryValueAt(L.split, y, r.answer, size), colour, 20);
      s += travel(now, a + 2.3, a + 3.3, entryValueAt(L.split, y, r.answer, size), [P[0] + 40, P[1] + 40], r.answer, colour, { size });
    }
    // What the person asked for stays beside them, and so does what they were shown.
    if (now >= a + 0.2) s += chip(16, askY, r.ask, '--c1', { anchor: 'start', size, opacity: phase(now, a + 0.2, a + 0.5) });
    if (now >= a + 3.3) {
      const ax = 16 + askW + 34;
      s += text(16 + askW + 17, askY + 6, '→', { size: 17, colour: '--muted' });
      s += chip(ax, askY, r.answer, colour, { anchor: 'start', size }) + pulse(now, a + 3.3, ...P, colour, 30);
    }
  }
  if (now >= 8.6) {
    const [big, sub, colour] = v.outcome;
    s += text(L.W / 2, L.H - 46, big, { size: small ? 19 : 21, weight: 600, colour });
    s += text(L.W / 2, L.H - 18, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, L.W, L.H);
}

const alts = {
  session: 'A trade buyer, signed in to a trade account, asks for the mug. The server takes the audience from the account, looks up the key ending trade and returns £16. A public visitor who is not signed in asks for mug?audience=trade. The server ignores the parameter, takes the audience public from the session, looks up the key ending public and returns £20.',
  address: 'Here the server takes the audience from the address. The trade buyer gets £16, as before. The public visitor asks for mug?audience=trade, the server builds the trade key, the lookup hits and the visitor is shown the trade price, £16. The cache checked nothing: it did exactly what the key asked.',
  personal: 'Alice is signed in. Her card is built with a greeting, Hi Alice, and saved under the public key. Bob opens the mug’s page next, his lookup of the public key hits, and he is shown Alice’s greeting.',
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
  caption: 'The key gives each audience its own card, but only the server’s check of the signed-in account decides who is in which audience. The third tab is the mistake the next section describes. Keys are shortened to their last part.',
});
