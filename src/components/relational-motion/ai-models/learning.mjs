// Figures for "What a model is and how it learns". Every value drawn comes from
// the recorded runs in learning-data.mjs; the motion only shows order and cause.
import { text, line, svg, phase, ease, chip, model, makeScene, arrowHead } from '../drawing.mjs';
import { actions } from '../foundations/core.mjs';
import { image, forward, trace, overfit, rare, testCounts, denoise } from './learning-data.mjs';

const pct = (p, digits = 0) => `${(p * 100).toFixed(digits)}%`;
const fmt = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2).replace(/\.?0+$/, '').replace(/^$/, '0');
const comma = n => n.toLocaleString('en-GB');
const disc = ([x, y], colour = '--blue', r = 8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(${colour})"/>`;
const between = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];

// An 8 × 8 picture in ink: each cell's darkness is its pixel value (0 to 1).
function pixels(x, y, values, cell = 14, opacity = 1) {
  let s = `<g opacity="${opacity}">`;
  values.forEach((v, i) => {
    const cx = x + (i % 8) * cell, cy = y + Math.floor(i / 8) * cell;
    s += `<rect x="${cx}" y="${cy}" width="${cell}" height="${cell}" fill="var(--color-text)" fill-opacity="${Math.max(0, Math.min(1, v)).toFixed(2)}"/>`;
  });
  return s + `<rect x="${x}" y="${y}" width="${cell * 8}" height="${cell * 8}" fill="none" stroke="var(--color-rule-strong)" stroke-width="1.2"/></g>`;
}
// A row of numbers drawn as cells. Positive values fill blue, negative values coral,
// zeros stay empty; the shade shows size.
function strip(x, y, values, cell, h, max, { grey = false, visible = values.length } = {}) {
  let s = '';
  values.forEach((v, i) => {
    if (i >= visible) return;
    const cx = x + i * cell, o = Math.min(1, Math.abs(v) / max);
    const fill = grey ? '--color-text' : v < 0 ? '--coral' : '--blue';
    s += `<rect x="${cx}" y="${y}" width="${cell}" height="${h}" fill="var(${fill})" fill-opacity="${(v === 0 ? 0 : .15 + .85 * o).toFixed(2)}" stroke="var(--color-rule-strong)" stroke-width=".6"/>`;
  });
  return s;
}
const down = (x, y0, y1) => line(`M${x} ${y0}V${y1}`, '--color-rule-strong') + arrowHead([x, y1], [0, 1]);

// Figure 1: one picture of a 3 through the trained network.
function network(t, small) {
  const W = small ? 440 : 760, H = small ? 990 : 860;
  const cx = W / 2, ax = small ? 64 : cx; // the arrows' line, and where their labels start
  const at = [.04, .2, .36, .52, .7]; // when each row appears
  const show = i => ease(phase(t, at[i], at[i] + .1));
  const L = small
    ? { a1: [280, 345], r1: 380, a2: [416, 476], r2: 510, a3: [546, 606], r3: 670, a4: [710, 770], r4: 910 }
    : { a1: [140, 205], r1: 240, a2: [276, 336], r2: 370, a3: [406, 472], r3: 530, a4: [570, 630], r4: 780 };
  const arrow = ([y0, y1], label, o) => `<g opacity="${o}">` + down(ax, y0, y1) + text(ax + 14, (y0 + y1) / 2 + 7, label, small ? 17 : 19, '--color-text-secondary', 'start') + '</g>';
  let s = '';
  // Row 0: the picture and the same values as a list of 64.
  const g = small ? { x: 30, y: 40, cell: 12 } : { x: 40, y: 34, cell: 14 };
  s += pixels(g.x, g.y, image.pixels.map(v => v / 16), g.cell);
  s += text(g.x + g.cell * 4, g.y + g.cell * 8 + 28, 'The picture', 19);
  const sx = small ? 40 : 200, sy = small ? 210 : 70, sc = small ? 5.6 : 8.4;
  s += `<g opacity="${show(0)}">` + strip(sx, sy, forward.input, sc, 26, 1, { grey: true });
  s += text(sx, sy - 14, '64 numbers, one per pixel, row by row', small ? 18 : 19, '--color-text', 'start');
  s += text(sx, sy + 54, '0, 0.06, 0.5, 0.63, 0.88, 0.63, 0, 0, 0, 0.75 …', small ? 16 : 18, '--color-text-secondary', 'start') + '</g>';
  if (!small) s += line(`M${g.x + g.cell * 8 + 12} ${sy + 13}H${sx - 12}`, '--color-rule-strong') + arrowHead([sx - 12, sy + 13], [1, 0]);
  // Row 1: multiply by the first table of weights.
  const hc = small ? 11.5 : 16, hx = cx - 16 * hc;
  const pos = forward.hiddenPre.filter(v => v > 0).length;
  s += arrow(L.a1, '× 64 by 32 weights, + 32 more', show(0));
  s += `<g opacity="${show(1)}">` + text(cx, L.r1 - 16, small ? `32 numbers: ${pos} positive, ${32 - pos} negative` : `32 numbers: ${pos} positive (blue), ${32 - pos} negative (coral)`, small ? 18 : 19) + strip(hx, L.r1, forward.hiddenPre, hc, 26, 4.25) + '</g>';
  // Row 2: the nonlinearity sets the negative ones to zero.
  s += arrow(L.a2, 'Negatives become 0', show(1));
  s += `<g opacity="${show(2)}">` + text(cx, L.r2 - 16, `The same 32, with ${forward.zeros} set to 0`, small ? 18 : 19) + strip(hx, L.r2, forward.hiddenPre.map(v => Math.max(0, v)), hc, 26, 4.25) + '</g>';
  // Row 3: multiply by the second table: ten scores, one per digit.
  const col = small ? 40 : 60, c0 = cx - 4.5 * col;
  s += arrow(L.a3, '× 32 by 10 weights, + 10 more', show(2));
  s += `<g opacity="${show(3)}">` + text(cx, L.r3 - 34, 'Ten scores, one for each digit', small ? 18 : 19);
  forward.scores.forEach((v, i) => { const r = Math.round(v * 10) / 10; s += text(c0 + i * col, L.r3, String(i), small ? 16 : 18, '--color-text-secondary') + text(c0 + i * col, L.r3 + 26, (r < 0 ? '−' : '') + Math.abs(r).toFixed(1), small ? 14 : 18, i === 3 ? '--color-text' : '--color-text-secondary'); });
  s += '</g>';
  // Row 4: the scores read as probabilities.
  const r4 = L.r4, bh = 110, grow = show(4);
  s += arrow(L.a4, 'Read as probabilities (softmax)', show(3));
  forward.probs.forEach((p, i) => {
    const x = c0 + i * col, h = Math.max(1.5, bh * p * grow);
    s += `<rect x="${x - (small ? 13 : 18)}" y="${r4 - h}" width="${small ? 26 : 36}" height="${h}" fill="var(${i === 3 ? '--teal' : '--stone'})"/>` + text(x, r4 + 26, String(i), small ? 16 : 18, '--color-text-secondary');
  });
  s += line(`M${c0 - 30} ${r4}H${c0 + 9 * col + 30}`, '--color-rule-strong');
  if (grow > .98) s += text(c0 + 3 * col, r4 - bh - 12, `3: ${pct(forward.probs[3], 1)}`, 19) + text(c0 + 9 * col, r4 - 14, pct(forward.probs[9], 1), 16, '--color-text-secondary');
  // A disc carries the numbers down each arrow in turn.
  [L.a1, L.a2, L.a3, L.a4].forEach(([y0, y1], i) => { const a = at[i] + .06, b = at[i + 1]; if (t > a && t < b) s += disc([ax, y0 + (y1 - y0) * ease(phase(t, a, b))]); });
  if (t > .9) s += text(cx, H - 20, '2,410 weights in all', 20);
  return svg(s, small, H);
}

// A chart frame with a log-scaled step axis.
function axes(box, ticks, yTicks, xLabel, yFmt) {
  const { x, y, w, h, lo, hi, ylo, yhi } = box;
  const X = s => x + w * Math.log(Math.max(s, lo) / lo) / Math.log(hi / lo);
  const Y = v => y + h - h * (v - ylo) / (yhi - ylo);
  let s = line(`M${x} ${y}V${y + h}H${x + w}`, '--color-rule-strong');
  ticks.forEach(k => { s += line(`M${X(k)} ${y + h}v6`, '--color-rule-strong') + text(X(k), y + h + 26, comma(k), 16, '--color-text-secondary'); });
  yTicks.forEach(v => { s += text(x - 10, Y(v) + 6, yFmt(v), 16, '--color-text-secondary', 'end') + line(`M${x} ${Y(v)}H${x + w}`, '--color-rule', 'stroke-dasharray="2 5"'); });
  s += text(x + w / 2, y + h + 52, xLabel, 17, '--color-text-secondary');
  return { s, X, Y };
}
const polyline = (pts, colour, extra = '') => pts.length > 1 ? line(`M${pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}`, colour, `stroke-width="2.2" ${extra}`) : '';

// Figure 2: the training run, with one held-out picture's probabilities.
function training(t, small) {
  const W = small ? 440 : 760, H = small ? 820 : 470;
  const lo = 1, hi = 1640;
  const u = ease(phase(t, .05, .9));
  const stepNow = t < .05 ? 0 : Math.exp(Math.log(hi) * u);
  const box = small ? { x: 70, y: 110, w: 340, h: 230 } : { x: 70, y: 60, w: 330, h: 290 };
  const { s: frame, X, Y } = axes({ ...box, lo, hi, ylo: 0, yhi: 2.8 }, [1, 10, 100, 1000], [0, 1, 2], 'Training step (log scale)', v => String(v));
  let s = frame + text(box.x - 50, box.y - 24, 'Average loss on the training pictures', 19, '--color-text', 'start');
  const pts = trace.filter(q => q.step >= 1 && q.step <= stepNow).map(q => [X(q.step), Y(q.loss)]);
  s += polyline(pts, '--blue');
  // Where the run has got to, and the probabilities for one picture at that moment.
  let k = 0; while (k < trace.length - 1 && trace[k + 1].step <= stepNow) k++;
  const a = trace[k], b = trace[Math.min(k + 1, trace.length - 1)];
  const f = b.step > a.step && stepNow > Math.max(a.step, .5) ? Math.min(1, Math.log(stepNow / Math.max(a.step, 1)) / Math.log(b.step / Math.max(a.step, 1))) : 0;
  const probs = a.probs.map((p, i) => p + (b.probs[i] - p) * f), loss = a.loss + (b.loss - a.loss) * f;
  if (stepNow >= 1) s += disc([X(stepNow), Y(loss)], '--blue', 6);
  const shown = Math.round(stepNow);
  s += text(small ? W / 2 : box.x + box.w / 2, small ? 36 : H - 14, t < .05 ? 'Before training: random weights' : `After step ${comma(shown)} of 1,640`, 20, '--color-text', 'middle');
  const p = small ? { gx: 40, gy: 440, bx: 150, by: 720, col: 27 } : { gx: 470, gy: 90, bx: 470, by: 370, col: 27 };
  s += pixels(p.gx, p.gy, image.pixels.map(v => v / 16), 9);
  s += text(p.gx + 84, p.gy + 20, 'A held-out picture', 18, '--color-text', 'start') + text(p.gx + 84, p.gy + 44, 'of a 3', 18, '--color-text', 'start');
  s += text(p.bx, p.by - (small ? 160 : 168), 'What the model says it is', 18, '--color-text', 'start');
  const bh = 120;
  probs.forEach((q, i) => {
    const x = p.bx + 14 + i * p.col, h = Math.max(1.5, bh * q);
    s += `<rect x="${x - 10}" y="${p.by - h}" width="20" height="${h}" fill="var(${i === 3 ? '--teal' : '--stone'})"/>` + text(x, p.by + 24, String(i), 16, '--color-text-secondary');
  });
  s += line(`M${p.bx} ${p.by}H${p.bx + 10 * p.col + 4}`, '--color-rule-strong');
  s += text(p.bx + 14 + 3 * p.col, p.by - Math.max(1.5, bh * probs[3]) - 10, pct(probs[3], probs[3] > .95 ? 1 : 0), 17);
  return svg(s, small, H);
}

// Figure 3: training accuracy against held-out accuracy, with clean or partly wrong labels.
function overfitting(t, small, v = 'noisy') {
  const run = overfit[v] ?? overfit.noisy;
  const W = small ? 440 : 760, H = small ? 560 : 470;
  const lo = 10, hi = 24600;
  const box = small ? { x: 74, y: 70, w: 336, h: 300 } : { x: 90, y: 60, w: 520, h: 300 };
  const { s: frame, X, Y } = axes({ ...box, lo, hi, ylo: .2, yhi: 1 }, [10, 100, 1000, 10000], [.2, .4, .6, .8, 1], 'Training step (log scale)', q => pct(q));
  const u = ease(phase(t, .05, .88)), stepNow = Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * u);
  let s = frame + text(box.x - 60, box.y - 26, 'Accuracy, scored against each picture’s label', 19, '--color-text', 'start');
  const seen = run.filter(([step]) => step <= stepNow);
  s += polyline(seen.map(([step, tr]) => [X(step), Y(tr)]), '--gold', 'stroke-dasharray="7 5"');
  s += polyline(seen.map(([step, , te]) => [X(step), Y(te)]), '--teal');
  const best = run.reduce((m, r) => (r[2] > m[2] ? r : m)), last = run.at(-1);
  if (t > .9) {
    const ex = box.x + box.w + 8;
    if (small) {
      s += text(W / 2, H - 92, `Training pictures (dashed): ${pct(last[1])} at the end`, 18, '--color-text');
      s += text(W / 2, H - 64, `Held-out pictures: best ${pct(best[2])} at step ${comma(best[0])},`, 18, '--color-text');
      s += text(W / 2, H - 40, `${pct(last[2])} at the end`, 18, '--color-text');
    } else {
      s += text(ex, Y(last[1]) + (v === 'noisy' ? -4 : -10), 'Training', 18, '--color-text', 'start') + text(ex, Y(last[1]) + (v === 'noisy' ? 18 : 12), pct(last[1]), 18, '--color-text', 'start');
      s += text(ex, Y(last[2]) + (v === 'noisy' ? 0 : 34), 'Held out', 18, '--color-text', 'start') + text(ex, Y(last[2]) + (v === 'noisy' ? 22 : 56), pct(last[2]), 18, '--color-text', 'start');
      if (v === 'noisy') s += disc([X(best[0]), Y(best[2])], '--teal', 5) + text(X(best[0]), Y(best[2]) - 16, `Best held-out: ${pct(best[2])}`, 17, '--color-text');
    }
  }
  if (!small && t > .9 && v === 'noisy') s += text(box.x + box.w / 2, H - 6, 'Labels: 389 of the 1,297 training pictures carry a wrong digit', 17, '--color-text-secondary');
  if (small && t > .9 && v === 'noisy') s += text(W / 2, H - 12, '389 of 1,297 training labels are wrong', 17, '--color-text-secondary');
  return svg(s, small, H);
}

// Figure 4: accuracy on each digit when the training data has fewer 8s.
function rarity(t, small, v = 'all') {
  const run = rare[v] ?? rare.all;
  const W = small ? 440 : 760, H = small ? 470 : 450;
  const col = small ? 38 : 60, x0 = W / 2 - 4.5 * col, base = small ? 300 : 280, bh = small ? 200 : 200;
  const grow = ease(phase(t, .1, .6));
  let s = text(W / 2, 32, 'Held-out pictures recognised, by digit', small ? 18 : 20);
  run.perDigit.forEach((p, i) => {
    const x = x0 + i * col, h = Math.max(1.5, bh * p * grow), eight = i === 8;
    s += `<rect x="${x - (small ? 13 : 20)}" y="${base - h}" width="${small ? 26 : 40}" height="${h}" fill="var(${eight ? '--coral' : '--stone'})"/>`;
    s += text(x, base + 26, String(i), 19, eight ? '--color-text' : '--color-text-secondary');
    s += text(x, base + 56, String(run.counts[i]), small ? 15 : 17, eight ? '--color-text' : '--color-text-secondary');
    if (grow > .98 && (eight || !small)) s += text(x, base - h - 10, pct(p), small ? 15 : 16, eight ? '--color-text' : '--color-text-secondary');
  });
  s += line(`M${x0 - 30} ${base}H${x0 + 9 * col + 30}`, '--color-rule-strong');
  s += text(W / 2, base + 86, 'Training pictures of each digit (row above)', small ? 16 : 17, '--color-text-secondary');
  if (t > .65) s += text(W / 2, H - 20, `All digits together: ${pct(run.overall, 1)}`, 19);
  return svg(s, small, H);
}

// Figure 5: the same kind of network, with 64 outputs read as pixels.
function denoising(t, small) {
  const W = small ? 440 : 760, H = small ? 420 : 430;
  const cell = small ? 10 : 13, size = cell * 8;
  let s = '';
  const cols = small ? [24, 170, 316] : [60, 330, 560];
  const heads = ['Noisy input', 'Model output', 'Original'];
  heads.forEach((h, i) => { s += text(cols[i] + size / 2, 34, h, 18, i === 2 ? '--color-text-secondary' : '--color-text'); });
  denoise.noisy.forEach((noisy, k) => {
    const y = 56 + k * (size + (small ? 46 : 18)), a = .06 + k * .22;
    s += pixels(cols[0], y, noisy, cell, ease(phase(t, a, a + .05)));
    const m = [(cols[0] + size + cols[1]) / 2, y + size / 2];
    s += line(`M${cols[0] + size + 10} ${m[1]}H${cols[1] - 10}`, '--color-rule-strong', small ? '' : 'stroke-dasharray="0"') + arrowHead([cols[1] - 10, m[1]], [1, 0]);
    if (!small) s += model(m[0], m[1], '', '', 96, 60);
    const go = phase(t, a + .05, a + .15);
    const d = between([cols[0] + size + 10, m[1]], [cols[1] - 10, m[1]], ease(go));
    if (go > 0 && go < 1 && (small || Math.abs(d[0] - m[0]) > 56)) s += disc(between([cols[0] + size + 10, m[1]], [cols[1] - 10, m[1]], ease(go)), '--blue', 7);
    s += pixels(cols[1], y, denoise.out[k], cell, ease(phase(t, a + .15, a + .2)));
    s += pixels(cols[2], y, denoise.clean[k], cell, ease(phase(t, .75, .85)));
  });
  return svg(s, small, H);
}

export const scenes = {
  network: makeScene('One picture through a small network', 11000, network,
    `An 8 by 8 picture of a handwritten 3 becomes 64 numbers between 0 and 1, read row by row: 0, 0.06, 0.5, 0.63, 0.88 and so on. Multiplying them by a table of 64 by 32 weights and adding 32 more gives 32 numbers, ${forward.hiddenPre.filter(v => v > 0).length} positive and ${32 - forward.hiddenPre.filter(v => v > 0).length} negative. The negative ones are set to 0. Multiplying the 32 by a table of 32 by 10 weights and adding 10 more gives ten scores, one per digit; the score for 3 is 12.6 and the next highest, for 9, is 7.0. Read as probabilities, the scores give 3 ${pct(forward.probs[3], 1)} and 9 ${pct(forward.probs[9], 1)}, with every other digit below 0.1%. The network has 2,410 weights in all.`,
    'Each layer multiplies a list of numbers by a table of weights and adds a few more. Between the two layers, every negative number becomes 0.'),
  training: makeScene('The loss falling as the weights are nudged', 13000, training,
    `Before training, with random weights, the average loss on the 1,297 training pictures is 2.66, and the model gives a held-out picture of a 3 a probability of ${pct(trace[0].probs[3])}. The loss falls slowly for the first 30 steps, then quickly, reaching 0.82 at step 100 and 0.15 at step 500, then slowly again, to 0.065 at step 1,640. The probability for the 3 rises with it: ${pct(trace.find(q => q.step === 100).probs[3])} at step 100, ${pct(trace.find(q => q.step === 500).probs[3])} at step 500 and ${pct(trace.at(-1).probs[3], 1)} at the end. The picture of the 3 was never used in training.`,
    'Each step nudges all 2,410 weights using 32 training pictures. The picture on the right was kept out of training.'),
  overfitting: makeScene('Learning the digits, then learning the mistakes', 13000, overfitting,
    'With 389 of 1,297 training labels changed to a wrong digit, the share of training pictures given their (sometimes wrong) label rises slowly to 68% by step 525, while the share of held-out pictures recognised correctly rises to its best, 95%. After about step 2,000 the model starts to fit the wrong labels: training accuracy climbs to 100% by step 24,600, and held-out accuracy falls to 72%. With correct labels, both lines rise together and stay high: 100% on training pictures and 98% on held-out pictures at the end.',
    'Dashed line: the pictures the model was trained on, scored against the labels it was given. Solid line: 500 held-out pictures, scored against their true digits.',
    { ...actions([['noisy', '3 in 10 labels wrong'], ['clean', 'All labels correct']]),
      altFor: v => v === 'clean'
        ? 'With all labels correct, accuracy on training pictures and on 500 held-out pictures rise together, and stay together: 100% on training pictures and 98% on held-out pictures after 24,600 steps.'
        : 'With 389 of 1,297 training labels wrong, held-out accuracy reaches its best, 95%, at step 525, while only 68% of training pictures get the label they were given. Later the model fits the wrong labels too: training accuracy reaches 100% and held-out accuracy falls to 72%.' }),
  rarity: makeScene('Fewer examples of one digit', 9000, rarity,
    `Trained on about 130 pictures of each digit, the network recognises between 83% and 100% of held-out pictures of each digit, 95.8% overall; 83% of 8s. Trained on only 20 pictures of 8, it recognises 64% of 8s (93.0% overall). Trained on only 5, it recognises 13% of 8s, calling most of them 1 or 9, while overall accuracy is still 88.2%.`,
    `The held-out set has ${testCounts[8]} pictures of 8. The other digits’ training pictures are the same in all three runs.`,
    { ...actions([['all', 'About 130 of each'], ['20', 'Only 20 eights'], ['5', 'Only 5 eights']]),
      altFor: v => ({
        all: 'Trained on about 130 pictures of each digit, the network recognises 83% of held-out 8s and 95.8% of all held-out pictures; the other digits range from 93% to 100%.',
        20: 'Trained on 20 pictures of 8 and about 130 of every other digit, the network recognises 64% of held-out 8s; overall accuracy is 93.0%.',
        5: 'Trained on 5 pictures of 8 and about 130 of every other digit, the network recognises 13% of held-out 8s, calling most of them 1 or 9; overall accuracy is still 88.2%.',
      })[v] }),
  denoising: makeScene('The same kind of network, with pixels as output', 9000, denoising,
    'Three held-out pictures, a 3, a 5 and a 6, each with random noise added, go into a network with 64 outputs. Its outputs, read as 64 pixel brightnesses, are clean-looking digits close to the originals, which are shown alongside for comparison.',
    'Each output is 64 numbers between 0 and 1, read as the brightness of each pixel.'),
};
