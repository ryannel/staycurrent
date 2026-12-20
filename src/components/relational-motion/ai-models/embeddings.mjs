// Figures for Embeddings and representations. Every number drawn here comes from
// a real run in December 2026 (see the article's closing section). The angle and
// contrastive-training scenes are diagrams of the idea, with no measured values.
import { text, line, svg, phase, ease, chip, chipWidth, bar, makeScene, arrowHead } from '../drawing.mjs';
import { actions } from '../foundations/core.mjs';

const fmt = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
// The cells stand for numbers without showing them, so they share one flat tint.
const shade = () => .5;

// 1. A token number picks one row of the embedding table.
const rows = [
  ['0', '…'], ['828', '“AT”'], ['829', '“ name”'], ['830', '“ true”'], ['831', '“val”'], ['151,935', '…'],
];
const values = [-0.0042, -0.0023, -0.0099, 0.0137];
function lookup(t, small) {
  const W = small ? 440 : 760, H = small ? 660 : 490;
  const L = small
    ? { tok: [110, 70], id: [320, 70], rowY: i => 200 + i * 44, label: 28, cells: 224, n: 9, out: 520, outX: 30, title: [W / 2, 160] }
    : { tok: [110, 140], id: [110, 250], rowY: i => 96 + i * 44, label: 260, cells: 430, n: 13, out: 412, outX: 260, title: [480, 50] };
  let s = text(...L.title, 'Embedding table: 151,936 rows × 896 numbers', small ? 18 : 20);
  // The token and its number.
  s += chip(...L.tok, '“ name”', '--blue', { size: 19 }) + text(L.tok[0], L.tok[1] + 44, 'token', 17, '--color-text-secondary');
  const showId = phase(t, .06, .14);
  const move = ease(phase(t, .16, .34)), flying = move > 0 && move < 1;
  if (small) s += line(`M${L.tok[0] + 62} ${L.tok[1]}H${L.id[0] - 46}`, '--color-rule-strong') + arrowHead([L.id[0] - 46, L.id[1]], [1, 0]);
  else s += line(`M${L.tok[0]} ${L.tok[1] + 56}V${L.id[1] - 26}`, '--color-rule-strong') + arrowHead([L.id[0], L.id[1] - 26], [0, 1]);
  // While its copy travels to the table, the number's own chip steps aside so the digits never print twice.
  s += chip(...L.id, '829', '--blue', { size: 19, opacity: flying ? .25 : showId }) + `<g opacity="${showId}">` + text(L.id[0], L.id[1] + 44, 'its number', 17, '--color-text-secondary') + '</g>';
  // The table rows.
  const hit = phase(t, .36, .44);
  rows.forEach(([id, tok], i) => {
    const y = L.rowY(i), target = id === '829';
    const dots = tok === '…';
    s += text(L.label, y + 7, dots ? `${id === '0' ? 'Row 0' : `Row ${id}`} …` : `${id}  ${tok}`, 18, target && hit > 0 ? '--color-text' : '--color-text-secondary', 'start');
    if (!dots) for (let c = 0; c < L.n; c++) {
      s += `<rect x="${L.cells + c * 21}" y="${y - 9}" width="18" height="18" rx="3" fill="var(${target && hit > 0 ? '--teal' : '--stone'})" opacity="${(shade(+id, c) * (target ? .6 + .4 * hit : .55)).toFixed(2)}"/>`;
    }
    if (!dots) s += text(L.cells + L.n * 21 + 6, y + 7, '…', 18, '--color-text-secondary', 'start');
  });
  // The number travels to its row.
  // The copy lands on the row's own number and fades into it.
  const target = [L.label + 15, L.rowY(2) + 1];
  if (flying) {
    const from = L.id, p = [from[0] + (target[0] - from[0]) * move, from[1] + (target[1] - from[1]) * move];
    s += chip(...p, '829', '--blue', { size: 17, filled: true, opacity: 1 - move ** 4 });
  }
  // Once the row is found, a faint path keeps the number tied to it.
  if (hit > 0) {
    // On the phone layout the number sits above the table title, and the row's label starting with 829 carries the link instead.
    if (!small) s += `<g opacity="${hit}">` + line(`M${L.id[0] + 34} ${L.id[1]}C${L.label - 60} ${L.id[1]} ${L.label - 60} ${L.rowY(2)} ${L.label - 14} ${L.rowY(2)}`, '--color-rule-strong', 'stroke-dasharray="3 5"') + '</g>';
  }
  if (hit > 0) s += `<rect x="${L.label - 10}" y="${L.rowY(2) - 20}" width="${L.cells + L.n * 21 + 30 - L.label}" height="40" rx="8" fill="none" stroke="var(--teal)" stroke-width="1.6" opacity="${hit}"/>`;
  // The row comes out as a vector.
  s += text(L.outX, L.out - (small ? 40 : 36), 'Row 829 is the vector for “ name”:', 18, '--color-text', 'start');
  let x = L.outX;
  values.forEach((v, k) => {
    const a = phase(t, .48 + k * .07, .54 + k * .07), label = v.toFixed(4).replace('-', '−'), w = chipWidth(label, 17);
    const cx = small ? L.outX + (k % 2) * 120 + 50 : x + w / 2;
    const cy = small && k >= 2 ? L.out + 46 : L.out;
    s += chip(cx, cy, label, '--teal', { size: 17, opacity: a });
    x += w + 10;
  });
  if (t > .8) s += text(L.outX, small ? L.out + 100 : L.out + 50, '… and 892 more, 896 in all', 18, '--color-text-secondary', 'start');
  return svg(s, small, H);
}

// 2. The rows nearest to a token's row, by cosine similarity.
const nearest = {
  paris: { word: '“ Paris”', rows: [['“Paris”', .789], ['“巴黎”', .647], ['“ paris”', .532], ['“ France”', .455], ['“ French”', .403], ['“法国”', .386], ['“ London”', .384]] },
  walked: { word: '“ walked”', rows: [['“ walk”', .748], ['“ walks”', .725], ['“ walking”', .706], ['“ Walk”', .686], ['“Walk”', .66], ['“walk”', .642], ['“ Walking”', .621]] },
  name: { word: '“ name”', rows: [['“ Name”', .809], ['“_name”', .787], ['“.name”', .786], ['“(name”', .779], ['“name”', .776], ['“(tab)name”', .765], ['“ names”', .76]] },
};
function neighbours(t, small, v = 'paris') {
  const set = nearest[v] ?? nearest.paris;
  const W = small ? 440 : 760, H = small ? 440 : 420;
  const x = small ? 170 : 300, width = small ? 190 : 340, y0 = small ? 90 : 96, gap = small ? 42 : 40;
  let s = text(W / 2, small ? 36 : 44, `Starting from the row for ${set.word}`, small ? 19 : 21);
  set.rows.forEach(([tok, c], k) => {
    const grow = ease(phase(t, .08 + k * .06, .3 + k * .06));
    s += bar(x, y0 + k * gap, width, c, tok, c.toFixed(2), '--blue', grow);
  });
  s += text(W / 2, H - 22, small ? 'How nearly each row points the same way (1 = same)' : 'How nearly each row points the same way as the token’s row (1 = same)', small ? 16 : 18, '--color-text-secondary');
  return svg(s, small, H);
}

// 3. Cosine similarity as an angle: a diagram, no measured values.
function angle(t, small) {
  const W = small ? 440 : 760, H = small ? 470 : 400;
  const O = small ? [220, 270] : [230, 290], R = small ? 160 : 200;
  const base = 15 * Math.PI / 180;
  // b sweeps from the same direction as a to the opposite one, settles at 60 degrees apart,
  // then stretches and shrinks once while the cosine stays put.
  const sweep = phase(t, .06, .54), back = ease(phase(t, .58, .7)), stretch = phase(t, .74, .92);
  const deg = sweep < 1 ? 180 * ease(sweep) : 180 - 120 * back;
  const th = base + deg * Math.PI / 180;
  const pt = (a, r) => [O[0] + r * Math.cos(a), O[1] - r * Math.sin(a)];
  const lb = R * .78 * (1 + .32 * Math.sin(Math.PI * 2 * stretch) * (stretch < .5 ? 1 : .6));
  const A = pt(base, R), B = pt(th, lb);
  let s = '';
  // The angle between them.
  const ar = 54, a0 = pt(base, ar), a1 = pt(th, ar);
  s += `<path d="M${a0[0]} ${a0[1]}A${ar} ${ar} 0 0 0 ${a1[0]} ${a1[1]}" fill="none" stroke="var(--color-rule-strong)" stroke-width="1.6"/>`;
  s += line(`M${O.join(' ')}L${A.join(' ')}`, '--coral') + arrowHead(A, [A[0] - O[0], A[1] - O[1]], '--coral', 10);
  s += line(`M${O.join(' ')}L${B.join(' ')}`, '--blue') + arrowHead(B, [B[0] - O[0], B[1] - O[1]], '--blue', 10);
  s += text(A[0] + 12, A[1] - 12, 'a', 21, '--color-text', 'start');
  // b's label sits beside its arrow, on the side away from a, so the two never crowd at the start.
  const bl = pt(th + .2, lb - 6);
  s += text(bl[0], bl[1] + 7, 'b', 21);
  s += `<circle cx="${O[0]}" cy="${O[1]}" r="3.5" fill="var(--color-text-secondary)"/>`;
  // The readout and a scale from -1 to 1.
  const cos = Math.cos(deg * Math.PI / 180);
  const sc = small ? { x0: 70, x1: 370, y: 380, rx: W / 2, ry: 40 } : { x0: 500, x1: 720, y: 220, rx: 610, ry: 150 };
  s += text(sc.rx, sc.ry, `${Math.round(deg)}° apart`, 20, '--color-text-secondary');
  s += text(sc.rx, sc.ry + 32, `cosine similarity ${fmt(cos)}`, 21);
  s += line(`M${sc.x0} ${sc.y}H${sc.x1}`, '--color-rule-strong');
  [[-1, '−1'], [0, '0'], [1, '1']].forEach(([v, l]) => {
    const x = sc.x0 + (v + 1) / 2 * (sc.x1 - sc.x0);
    s += line(`M${x} ${sc.y - 7}V${sc.y + 7}`, '--color-rule-strong') + text(x, sc.y + 34, l, 18, '--color-text-secondary');
  });
  const mx = sc.x0 + (cos + 1) / 2 * (sc.x1 - sc.x0);
  s += `<circle cx="${mx}" cy="${sc.y}" r="8" fill="var(--blue)"/>`;
  if (t > .74) s += text(small ? W / 2 : sc.rx, small ? H - 18 : sc.y + 90, small ? 'Only the angle counts, not the length' : 'Only the angle counts,', 18, '--color-text-secondary') + (small ? '' : text(sc.rx, sc.y + 116, 'not the length', 18, '--color-text-secondary'));
  return svg(s, small, H);
}

// 4. One query against six page titles, in two embedding models.
const titles = ['Recovering access to your account', 'Choosing a strong password', 'Changing your email address', 'Turning on two-step verification', 'Exporting your data', 'A recipe for tomato soup'];
const scores = { minilm: [.564, .406, .306, .069, .107, .063], bge: [.69, .688, .561, .539, .482, .366] };
// When the reader switches model, the bars move from the old scores to the new ones,
// so both sets are seen together; a Replay of the same model grows them from zero.
let shown = 'minilm', from = null, lastT = 0;
// Put the score at the end of its own bar; step past the other model's mark only if they would touch.
const labelX = (x0, w, c, o) => {
  const end = x0 + w * c + 10, m = x0 + w * o;
  return m >= end - 6 && m <= end + 50 ? m + 10 : end;
};

function search(t, small, v = 'minilm') {
  if (!scores[v]) v = 'minilm';
  if (v !== shown) { from = shown; shown = v; } else if (t < lastT) from = null;
  lastT = t;
  const sc = scores[v], other = scores[v === 'minilm' ? 'bge' : 'minilm'], prev = from && scores[from];
  const W = small ? 440 : 760, H = small ? 560 : 430;
  let s = chip(W / 2, small ? 34 : 36, 'How do I reset my password?', '--coral', { size: small ? 17 : 19 });
  sc.forEach((c, k) => {
    const grow = ease(phase(t, .1 + k * .07, .34 + k * .07));
    const now = prev ? prev[k] + (c - prev[k]) * grow : c * grow;
    // A thin mark keeps the other model's score in view.
    const mark = (x0, w, y, h) => `<rect x="${x0 + w * other[k] - 1.5}" y="${y - 4}" width="3" height="${h + 8}" rx="1" fill="var(--color-text-secondary)"/>`;
    if (small) {
      const y = 100 + k * 70;
      s += text(30, y, titles[k], 17, '--color-text', 'start');
      s += `<rect x="30" y="${y + 12}" width="300" height="16" rx="3" fill="var(--color-surface-alt)"/><rect x="30" y="${y + 12}" width="${Math.max(2, 300 * now)}" height="16" rx="3" fill="var(--blue)"/>` + mark(30, 300, y + 12, 16);
      if (grow > .98) s += text(labelX(30, 300, c, other[k]), y + 26, c.toFixed(2), 17, '--color-text', 'start');
    } else {
      const y = 100 + k * 44;
      s += bar(400, y, 260, now, titles[k], '', '--blue', 1) + mark(400, 260, y - 9, 18);
      if (grow > .98) s += text(labelX(400, 260, c, other[k]), y + 7, c.toFixed(2), 18, '--color-text', 'start');
    }
  });
  const otherName = v === 'minilm' ? 'bge-small-en-v1.5' : 'all-MiniLM-L6-v2';
  if (small) s += text(W / 2, H - 46, 'A full bar is a cosine similarity of 1', 16, '--color-text-secondary') + text(W / 2, H - 20, `Thin mark: score in ${otherName}`, 16, '--color-text-secondary');
  else s += text(W / 2, H - 46, 'Cosine similarity of each title with the question; a full bar is 1', 18, '--color-text-secondary') + text(W / 2, H - 20, `Thin mark: the same title’s score in ${otherName}`, 18, '--color-text-secondary');
  return svg(s, small, H);
}

// 5. Validation reviews placed along a direction found from labelled reviews.
const hist = {
  few: { pos: [1, 7, 44, 70, 101, 112, 67, 33, 7, 2], neg: [2, 9, 49, 98, 102, 97, 50, 17, 4, 0], acc: '55%', from: '16 reviews' },
  many: { pos: [4, 7, 23, 33, 55, 65, 83, 67, 53, 54], neg: [47, 67, 81, 88, 72, 48, 17, 4, 4, 0], acc: '78%', from: '4,000 reviews' },
};
function direction(t, small, v = 'many') {
  const h = hist[v] ?? hist.many;
  const W = small ? 440 : 760, H = small ? 560 : 460;
  const ax = small ? { x0: 40, w: 36, bw: 28, y: 290, k: 1.1 } : { x0: 60, w: 50, bw: 40, y: 245, k: 1.2 };
  let s = '';
  const grow = ease(phase(t, .1, .6));
  h.pos.forEach((n, i) => {
    const x = ax.x0 + i * ax.w + (ax.w - ax.bw) / 2, hh = n * ax.k * grow;
    s += `<rect x="${x}" y="${ax.y - 2 - hh}" width="${ax.bw}" height="${hh}" rx="2" fill="var(--blue)"/>`;
  });
  h.neg.forEach((n, i) => {
    const x = ax.x0 + i * ax.w + (ax.w - ax.bw) / 2, hh = n * ax.k * grow;
    s += `<rect x="${x}" y="${ax.y + 2}" width="${ax.bw}" height="${hh}" rx="2" fill="var(--coral)"/>`;
  });
  const x1 = ax.x0 + 10 * ax.w, mid = ax.x0 + 5 * ax.w;
  s += line(`M${ax.x0 - 10} ${ax.y}H${x1 + 10}`, '--color-text-secondary');
  s += line(`M${mid} ${ax.y - 150}V${ax.y + 150}`, '--color-rule-strong', 'stroke-dasharray="5 6"') + text(mid, ax.y - 160, 'midpoint', 17, '--color-text-secondary');
  const sideY = small ? ax.y + 186 : ax.y + 180;
  s += text(ax.x0 - 10, sideY, '← negative side', 17, '--color-text-secondary', 'start') + text(x1 + 10, sideY, 'positive side →', 17, '--color-text-secondary', 'end');
  if (small) {
    s += text(30, 40, 'Positive reviews (bars above)', 18, '--blue', 'start') + text(30, 66, 'Negative reviews (bars below)', 18, '--coral', 'start');
    if (t > .7) s += text(W / 2, H - 46, `Direction found from ${h.from}:`, 18) + text(W / 2, H - 20, `${h.acc} on the correct side of the midpoint`, 18);
  } else {
    s += text(ax.x0, 28, 'Positive reviews (bars above)', 19, '--blue', 'start') + text(ax.x0, 54, 'Negative reviews (bars below)', 19, '--coral', 'start');
    if (t > .7) ['Found from', `${h.from}:`, `${h.acc} of 872 unseen`, 'reviews land on the', 'correct side of', 'the midpoint'].forEach((l, i) => { s += text(578, 160 + i * 28, l, 18, '--color-text', 'start'); });
  }
  return svg(s, small, H);
}

// 6. Contrastive training, as a diagram. Images and captions sit in separate regions of the
// shared space (the modality gap). Training moves each caption to the place in its region
// that matches its image's place in the image region, pulling matching pairs into line and
// pushing the other captions away; the images move too.
const pairs = [
  { img: 'bicycle photo', cap: '“a red bicycle”', colour: '--coral' },
  { img: 'lantern photo', cap: '“a brass lantern”', colour: '--blue' },
  { img: 'soup photo', cap: '“a bowl of soup”', colour: '--gold' },
];
function photo(x, y, label, colour) {
  const w = chipWidth(label, 17) + 6, h = 40;
  return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="3" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>` + text(x, y + 6, label, 17);
}
function contrastive(t, small) {
  const W = small ? 440 : 760, H = small ? 680 : 550;
  const G = small
    ? { ix: 108, cx: 324, w: [188, 204], rows: [190, 330, 470], bunch: [250, 310, 370], low: [370, 430, 490], head: 120, regionTop: 140, regionBottom: 530 }
    : { ix: 190, cx: 560, w: [300, 300], rows: [150, 260, 370], bunch: [205, 260, 315], low: [315, 370, 425], head: 90, regionTop: 108, regionBottom: 450 };
  const p = ease(phase(t, .15, .8));
  const mix = (a, b) => a + (b - a) * p;
  // Before training the images are bunched and the captions sit low, so no caption is level
  // with its own image (the bicycle caption is level with the soup photo). Order is kept, so no
  // two captions cross on the way.
  const img = pairs.map((_, i) => [G.ix, mix(G.bunch[i], G.rows[i])]);
  const cap = pairs.map((_, i) => [G.cx, mix(G.low[i], G.rows[i])]);
  let s = '';
  // The two regions of the shared space.
  [[G.ix, 'Images', G.w[0]], [G.cx, 'Captions', G.w[1]]].forEach(([x, label, w]) => {
    s += `<rect x="${x - w / 2}" y="${G.regionTop}" width="${w}" height="${G.regionBottom - G.regionTop}" rx="16" fill="none" stroke="var(--color-rule)" stroke-width="1.4"/>` + text(x, G.head, label, small ? 18 : 19, '--color-text-secondary');
  });
  // While training runs: matching pairs are pulled into line, the others pushed apart.
  if (p > 0 && p < 1) {
    const fade = Math.sin(Math.PI * p);
    const edge = small ? [52, 82] : [64, 84];
    pairs.forEach((q, i) => pairs.forEach((_, j) => {
      const a = [img[i][0] + edge[0], img[i][1]], b = [cap[j][0] - edge[1], cap[j][1]];
      if (i === j) s += line(`M${a.join(' ')}L${b.join(' ')}`, q.colour, 'stroke-dasharray="4 6"');
      else s += `<g opacity="${(.55 * fade).toFixed(2)}">` + line(`M${a.join(' ')}L${b.join(' ')}`, '--color-text-secondary', 'stroke-dasharray="2 7"') + '</g>';
    }));
  }
  pairs.forEach((q, i) => { s += photo(...img[i], q.img, q.colour) + chip(...cap[i], q.cap, q.colour, { size: 17 }); });
  const label = t < .15 ? ['Before training: no caption sits', 'level with its own image']
    : t < .82 ? ['Training pulls matching pairs into line', 'and pushes the other captions away']
    : ['After: each caption sits where its own image sits,', 'but images and captions keep separate regions'];
  const by = small ? H - 82 : H - 62;
  label.forEach((l, k) => { s += text(W / 2, by + k * 28, l, small ? 17 : 19, '--color-text-secondary'); });
  s += text(W / 2, small ? 34 : 34, small ? 'Square corners: images. Round: captions.' : 'Square corners: images. Round ends: captions.', small ? 16 : 18, '--color-text-secondary');
  return svg(s, small, H);
}

export const scenes = {
  lookup: makeScene('A token’s number picks one row of a table', 9000, lookup,
    'The token “ name” has the number 829. The model’s embedding table has 151,936 rows of 896 numbers, one row per token in the vocabulary. Row 828 is the token “AT” and row 830 is “ true”, which have nothing to do with “ name”. The number 829 selects row 829, and that row comes out as the token’s vector: −0.0042, −0.0023, −0.0099, 0.0137 and 892 more numbers.',
    'The first step inside a language model: each token’s number selects a row of 896 numbers from a table of 151,936 rows. Neighbouring numbers are unrelated tokens.'),
  neighbours: makeScene('The rows nearest to one token', 7000, neighbours,
    'Nearest rows to “ Paris”, by cosine similarity: “Paris” without the space 0.79, the Chinese word for Paris 0.65, “ paris” in lower case 0.53, “ France” 0.46, “ French” 0.40, the Chinese word for France 0.39 and “ London” 0.38.',
    'The seven rows of the embedding table closest in direction to one token’s row. Quotation marks show where a token includes its leading space, and (tab) stands for a tab character.',
    { ...actions([['paris', '“ Paris”'], ['walked', '“ walked”'], ['name', '“ name”']]),
      altFor: v => v === 'walked'
        ? 'Nearest rows to “ walked”, by cosine similarity: “ walk” 0.75, “ walks” 0.73, “ walking” 0.71, “ Walk” 0.69, “Walk” 0.66, “walk” 0.64 and “ Walking” 0.62.'
        : v === 'name'
          ? 'Nearest rows to “ name”, by cosine similarity: “ Name” 0.81, “_name” 0.79, “.name” 0.79, “(name” 0.78, “name” 0.78, “name” after a tab 0.77 and “ names” 0.76.'
          : undefined }),
  angle: makeScene('Similarity as the angle between two arrows', 9000, angle,
    'Two arrows, a and b, start from the same point. As b turns away from a, the cosine of the angle between them falls from 1 when they point the same way, through 0 at right angles, to −1 when they point in opposite directions. It settles at 60 degrees apart, a cosine similarity of 0.50. The arrows are different lengths; only the angle affects the cosine.',
    'Cosine similarity depends only on the angle between two vectors. The same calculation works for 2 numbers or 896.'),
  search: makeScene('Six titles scored against one question', 8000, search,
    'Question: “How do I reset my password?” Cosine similarity in all-MiniLM-L6-v2: Recovering access to your account 0.56, Choosing a strong password 0.41, Changing your email address 0.31, Turning on two-step verification 0.07, Exporting your data 0.11, A recipe for tomato soup 0.06.',
    'One question against six page titles, embedded by two small open embedding models. The titles stay in the same order for both models, so each row can be compared.',
    { ...actions([['minilm', 'all-MiniLM-L6-v2'], ['bge', 'bge-small-en-v1.5']]),
      altFor: v => v === 'bge'
        ? 'Question: “How do I reset my password?” Cosine similarity in bge-small-en-v1.5: Recovering access to your account 0.69, Choosing a strong password 0.69, Changing your email address 0.56, Turning on two-step verification 0.54, Exporting your data 0.48, A recipe for tomato soup 0.37.'
        : undefined }),
  direction: makeScene('Reviews placed along one direction', 8000, direction,
    'A histogram of 872 film reviews the direction was not found from, placed by their position along it. With a direction found from 4,000 labelled reviews, positive reviews mostly fall on the positive side and negative reviews on the negative side, with overlap in the middle: 78% land on the correct side.',
    'Each review’s sentence embedding, measured along the direction from the average negative review to the average positive one. Reviews beyond the ends of the axis are counted in the end bars.',
    { ...actions([['many', 'Found from 4,000 reviews'], ['few', 'Found from 16 reviews']]),
      altFor: v => v === 'few'
        ? 'The same 872 reviews, placed along a direction found from only 16 labelled reviews. Positive and negative reviews overlap almost completely: 55% land on the correct side, where guessing would get about 50%.'
        : undefined }),
  contrastive: makeScene('Training two encoders into one space', 9000, contrastive,
    'A diagram. The shared space has an image region and a caption region. Three images (a bicycle photo, a lantern photo and a soup photo) sit bunched in the image region, and their captions sit low in the caption region, so no caption is level with its own image. While training runs, a dashed line joins each image to its own caption and fainter lines join it to the two other captions: training pulls the matching pairs into line and pushes the others apart, moving both images and captions. At the end each caption sits in the caption region at the same height as its own image, and the images have spread apart. Images and captions still occupy separate regions.',
    'A diagram of contrastive training, not a measurement. Images and captions are embedded by separate encoders into one shared space, where they keep separate regions.'),
};
