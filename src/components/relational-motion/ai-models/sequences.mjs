// Figures for "Generating one token at a time". Every probability, reply and count
// comes from real runs of Qwen2.5-0.5B-Instruct and Qwen2.5-1.5B-Instruct on CPU in
// December 2026 (see the article's closing section). The motion shows order and cause,
// never timing.
import { text, line, svg, phase, ease, chip, chipWidth, bar, makeScene, arrowHead, esc } from '../drawing.mjs';
import { actions } from '../foundations/core.mjs';

const pct = p => p <= 0 ? '0%' : p >= .995 ? (p >= .99995 ? '100%' : '>99%') : p < .01 ? '<1%' : `${Math.round(p * 100)}%`;
const fade = (body, o) => o >= 1 ? body : o <= 0 ? '' : `<g opacity="${o.toFixed(3)}">${body}</g>`;
const wrap = (value, limit) => {
  const lines = []; let current = '';
  for (const word of String(value).split(' ')) {
    if (current && (current + ' ' + word).length > limit) { lines.push(current); current = word; } else current += (current ? ' ' : '') + word;
  }
  if (current) lines.push(current);
  return lines;
};
// A numbered marker: a small disc with a digit, for counting draws on a ruler.
const marker = (x, y, n, colour = '--color-text') => `<circle cx="${x}" cy="${y}" r="12" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.6"/>` + text(x, y + 6, String(n), 16, '--color-text');

// ---------------------------------------------------------------------------
// Figure: a random number picks the token.
// The model's probabilities for the first token of the reply to
// "Pick a colour for a button that confirms a payment. Reply with one word."
const colourShares = [['Green', .3188], ['Blue', .2573], ['Red', .2558], ['Yellow', .0879], ['All other tokens', .0802]];
// Five uniform random numbers (Python's random.Random(7)), each mapped to the token
// whose stretch of the ruler it lands in.
const draws = [.324, .151, .651, .072, .536];
const pickFor = u => { let c = 0; for (const [name, p] of colourShares) { c += p; if (u < c) return name; } return 'All other tokens'; };

function pick(t, small, v = 'sample') {
  const greedy = v === 'greedy';
  const W = small ? 440 : 760, H = small ? 400 : 370;
  const x0 = small ? 30 : 60, x1 = small ? 410 : 700, span = x1 - x0;
  const ry = small ? 112 : 104, rh = small ? 54 : 44;
  const xAt = u => x0 + span * u;
  let s = '';
  // Which draw is in progress.
  const slot = k => [.08 + k * .17, .08 + k * .17 + .15];
  const chosenNow = new Set();
  draws.forEach((u, k) => { const [a] = slot(k); if (t >= a + .07) chosenNow.add(k); });
  const active = draws.findIndex((u, k) => { const [a, b] = slot(k); return t >= a && t < b; });
  // The ruler, divided by probability.
  let c = 0;
  colourShares.forEach(([name, p], i) => {
    const a = xAt(c), b = xAt(c + p); c += p;
    const hit = active >= 0 && (greedy ? i === 0 : pickFor(draws[active]) === name) && t >= slot(active)[0] + .07;
    s += `<rect x="${a}" y="${ry - rh / 2}" width="${b - a}" height="${rh}" fill="var(${hit ? '--teal' : '--color-surface-alt'})" fill-opacity="${hit ? .35 : 1}" stroke="var(--color-text-secondary)" stroke-width="1.2"/>`;
    const mid = (a + b) / 2;
    if (i < 3) {
      if (small) s += text(mid, ry - 4, name, 17) + text(mid, ry + 18, pct(p), 16, '--color-text-secondary');
      else s += text(mid, ry + 7, `${name} ${pct(p)}`, 19);
    } else {
      // The two narrow stretches are labelled below the ruler, on separate lines.
      const y = ry + rh / 2 + (i === 3 ? 30 : 56);
      const anchor = i === 3 ? (small ? 'end' : 'middle') : 'end';
      const lx = i === 3 ? (small ? mid + 6 : mid) : x1;
      s += line(`M${mid} ${ry + rh / 2 + 2}V${y - 18}`, '--color-rule-strong');
      s += text(lx, y, `${name} ${pct(p)}`, small ? 17 : 18, '--color-text', anchor);
    }
  });
  s += text(x0, ry + rh / 2 + 30, '0', 17, '--color-text-secondary', 'middle') + text(x1 + 14, ry + 6, '1', 17, '--color-text-secondary', 'start');
  // The draws: a numbered marker falls onto the ruler, then the reply is recorded below.
  const rowY = small ? 320 : 290, gap = small ? 78 : 130, first = W / 2 - 2 * gap;
  s += text(W / 2, rowY - 82, greedy ? 'Five runs, always the highest chance' : 'Five runs, each with a new random number', small ? 17 : 19, '--color-text-secondary');
  draws.forEach((u, k) => {
    const [a] = slot(k), x = greedy ? xAt(.3188 / 2) + (k - 2) * (small ? 22 : 36) : xAt(u);
    // On phones neighbouring markers would touch, so raise every other one by position:
    // draws 2 and 5 when sampling, the even ones when greedy.
    const raised = small && (greedy ? k % 2 === 1 : k === 1 || k === 4);
    const rest = ry - rh / 2 - 20 - (raised ? 26 : 0);
    const fall = ease(phase(t, a, a + .07));
    if (fall > 0) {
      const y = 14 + (rest - 14) * fall;
      if (!greedy) s += line(`M${x} ${y + 12}V${ry - rh / 2}`, fall >= 1 ? '--color-text-secondary' : '--color-rule-strong');
      s += marker(x, y, k + 1);
      if (k === active && !greedy && fall > .2) s += text(x + 18, y + 6, `${u.toFixed(3)}`, 16, '--color-text-secondary', 'start');
    }
    if (chosenNow.has(k)) {
      const name = greedy ? 'Green' : pickFor(u), cx = first + k * gap;
      const land = ease(phase(t, a + .07, a + .14));
      s += fade(marker(cx, rowY - 40, k + 1) + chip(cx, rowY, name, '--teal', { filled: true, size: small ? 16 : 18 }) + text(cx, rowY + 34, greedy ? 'highest' : u.toFixed(3), small ? 15 : 16, '--color-text-secondary'), land);
    }
  });
  if (t > .94) s += text(W / 2, H - 12, greedy ? 'The same reply every time: Green' : 'Three different replies from one request', small ? 18 : 19);
  return svg(s, small, H);
}

// ---------------------------------------------------------------------------
// Figure: what temperature and the cut-offs do to the same probabilities.
const settingTokens = ['Green', 'Blue', 'Red', 'Yellow', 'White', 'Purple', 'Black'];
const grid = {
  '0:none': [[1, 0, 0, 0, 0, 0, 0], 0, 1], '0:topk3': [[1, 0, 0, 0, 0, 0, 0], 0, 1], '0:topp09': [[1, 0, 0, 0, 0, 0, 0], 0, 1], '0:minp01': [[1, 0, 0, 0, 0, 0, 0], 0, 1],
  '0.5:none': [[.4209, .274, .271, .032, .0005, .0005, .0004], .0007, 151936],
  '0.5:topk3': [[.4357, .2837, .2806, 0, 0, 0, 0], 0, 3], '0.5:topp09': [[.4357, .2837, .2806, 0, 0, 0, 0], 0, 3], '0.5:minp01': [[.4357, .2837, .2806, 0, 0, 0, 0], 0, 3],
  '1:none': [[.3188, .2573, .2558, .0879, .011, .0105, .0096], .049, 151936],
  '1:topk3': [[.3832, .3092, .3075, 0, 0, 0, 0], 0, 3], '1:topp09': [[.3466, .2797, .2781, .0956, 0, 0, 0], 0, 4], '1:minp01': [[.3466, .2797, .2781, .0956, 0, 0, 0], 0, 4],
  '1.5:none': [[.2057, .1783, .1776, .0871, .0218, .0211, .02], .2883, 151936],
  '1.5:topk3': [[.3663, .3175, .3163, 0, 0, 0, 0], 0, 3], '1.5:topp09': [[.2286, .1981, .1974, .0968, .0242, .0235, .0222], .2092, 119], '1.5:minp01': [[.2974, .2578, .2568, .126, .0316, .0305, 0], 0, 6],
};
const temperatureLabel = { '0': 'Temperature 0 (greedy)', '0.5': 'Temperature 0.5', '1': 'Temperature 1', '1.5': 'Temperature 1.5' };
const cutLabel = { none: 'No cut-off', topk3: 'Top-k 3', topp09: 'Top-p 0.9', minp01: 'Min-p 0.1' };
const count = n => n.toLocaleString('en-GB');

function settings(t, small, v = '1:none') {
  const [temp, cut] = v.split(':');
  const [after, otherAfter, kept] = grid[v] ?? grid['1:none'];
  const [before, otherBefore] = grid['1:none'];
  const W = small ? 440 : 760, H = small ? 520 : 480;
  const bx = small ? 170 : 300, bw = small ? 190 : 330, y0 = small ? 132 : 128, gap = small ? 44 : 40;
  // Two beats: temperature first (the count is unchanged), then the cut-off (the count
  // drops). A beat with nothing to change is skipped.
  const [mid, otherMid] = grid[`${temp}:none`];
  const hasTemp = temp !== '1', hasCut = cut !== 'none' && temp !== '0';
  const grow = ease(phase(t, .04, .26));
  const m1 = hasTemp ? ease(phase(t, .34, .56)) : 1, m2 = hasCut ? ease(phase(t, .66, .88)) : 1;
  const morph = hasTemp || hasCut ? Math.max(hasTemp ? m1 : 0, hasCut ? m2 : 0) : 0;
  // The heading and count change only once the bars have settled for that beat.
  const tempDone = !hasTemp || t >= .56, cutDone = !hasCut || t >= .88;
  const heading = !tempDone || (!hasTemp && !cutDone) ? 'The model’s probabilities, temperature 1'
    : !cutDone ? `${temperatureLabel[temp]}, before any cut-off`
    : `${temperatureLabel[temp]}, ${cutLabel[cut].toLowerCase()}`;
  let s = text(W / 2, 36, heading, small ? 19 : 21);
  const left = cutDone && tempDone ? kept : 151936;
  s += text(W / 2, 72, `Tokens that can be picked: ${count(left)}`, small ? 17 : 18, '--color-text-secondary');
  const rows = [...settingTokens.map((name, i) => [name, before[i], mid[i], after[i]]), ['Beyond these seven', otherBefore, otherMid, otherAfter]];
  rows.forEach(([name, p0, pm, p1], k) => {
    const y = y0 + k * gap, p = t < .6 ? p0 + (pm - p0) * m1 : pm + (p1 - pm) * m2;
    // The bar, with its value printed clear of both the bar and the tick.
    const changed = v !== '1:none' && Math.abs(p1 - p0) > .002;
    const w = Math.max(2, bw * p * grow), reach = Math.max(w, changed ? bw * p0 : 0);
    s += text(bx - 12, y + 7, name, small ? (k === rows.length - 1 ? 16 : 18) : 19, '--color-text', 'end');
    s += `<rect x="${bx}" y="${y - 9}" width="${bw}" height="18" rx="3" fill="var(--color-surface-alt)"/><rect x="${bx}" y="${y - 9}" width="${w}" height="18" rx="3" fill="var(${k === rows.length - 1 ? '--stone' : '--blue'})"/>`;
    // Where the model put this token, kept as a tick once the setting has changed it.
    if (changed) s += fade(line(`M${bx + bw * p0} ${y - 14}V${y + 14}`, '--coral'), grow);
    if (grow > .98) s += text(bx + reach + 10, y + 7, pct(p), small ? 17 : 18, '--color-text', 'start');
  });
  if (v !== '1:none') s += text(W / 2, H - 18, 'Coral tick: the model’s own probability, at temperature 1', small ? 16 : 18, '--color-text-secondary');
  return svg(s, small, H);
}
const tokensWord = n => n === 1 ? '1 token' : `${count(n)} tokens`;
const settingsAlt = v => {
  const [temp, cut] = v.split(':');
  const [after, other, kept] = grid[v] ?? grid['1:none'];
  const parts = settingTokens.map((name, i) => `${name} ${pct(after[i])}`).join(', ');
  const own = v === '1:none' ? '' : ' At temperature 1 with no cut-off, the model’s own probabilities are Green 32%, Blue 26%, Red 26%, Yellow 9%, White and Purple 1% each, Black just under 1%, and all others together 5%.';
  return `With ${temperatureLabel[temp].toLowerCase()} and ${cutLabel[cut].toLowerCase()}, ${tokensWord(kept)} can be picked: ${parts}, and all other tokens together ${pct(other)}.${own} At temperature 1.5, top-k 3 keeps 3 tokens, top-p 0.9 keeps 119 and min-p 0.1 keeps 6.`;
};

// ---------------------------------------------------------------------------
// Figure: the first token commits the explanation.
// Qwen2.5-1.5B-Instruct, "Is 391 a prime number? Start your reply with Yes or No, then explain."
const branches = [
  { name: 'No', p: .6443, colour: '--teal', reply: [['No, 391 is not a prime number. It can be factored as 17 × 23.', '--color-text']] },
  { name: 'Yes', p: .3484, colour: '--coral', reply: [
    ['Yes, 391 is a prime number.', '--color-text', true],
    ['… To determine if 391 is a prime number, we check for divisibility by all integers from 2 up to the square root of 391 (approximately 19.76).', '--color-text'],
    ['Since 391 is not divisible by any integer between 2 and 19, it has no divisors other than 1 and itself …', '--color-text', true],
  ] },
];
function commit(t, small) {
  const W = small ? 440 : 760, H = small ? 720 : 520;
  let s = '';
  const q = 'Is 391 a prime number? Start your reply with Yes or No, then explain.';
  wrap(q, small ? 38 : 70).forEach((l, i) => { s += text(W / 2, 34 + i * 26, l, small ? 18 : 19, '--color-text-secondary'); });
  const qy = small ? 60 : 34;
  // First-token probabilities.
  const bx = small ? 160 : 330, by = qy + 58, grow = ease(phase(t, .04, .2));
  s += text(W / 2, by - 8, '', 1);
  branches.forEach((b, i) => { s += bar(bx, by + i * 38, small ? 200 : 260, b.p, b.name, pct(b.p), b.colour, grow); });
  // Two columns (desktop) or two blocks (phone) of reply, typed out in order.
  const blocks = small
    ? branches.map((b, i) => ({ ...b, x: 24, y: i === 0 ? by + 120 : by + 290, limit: 42 }))
    : branches.map((b, i) => ({ ...b, x: i === 0 ? 30 : 400, y: by + 120, limit: 36 }));
  blocks.forEach((b, i) => {
    const start = .25 + i * .3, end = start + (i === 0 ? .14 : .4);
    const shown = phase(t, start, end);
    if (shown <= 0) return;
    s += text(b.x, b.y, `If “${b.name}” is picked first`, small ? 18 : 19, '--color-text', 'start');
    if (!small) s += line(`M${b.x} ${b.y + 14}H${b.x + 330}`, b.colour);
    else s += line(`M${b.x} ${b.y + 14}H${b.x + 392}`, b.colour);
    const lines = b.reply.flatMap(([para, colour, wrong]) => wrap(para, b.limit).map(l => [l, colour, wrong]));
    const total = lines.reduce((n, [l]) => n + l.length, 0);
    let budget = Math.floor(total * shown), y = b.y + 46;
    for (const [l, colour, wrong] of lines) {
      if (budget <= 0) break;
      const shownText = l.slice(0, budget);
      s += text(b.x, y, shownText, small ? 16 : 17, colour, 'start');
      // A false claim is underlined, so colour keeps its one job: which branch.
      if (wrong) s += line(`M${b.x} ${y + 5}H${b.x + shownText.length * (small ? 16 : 17) * .5}`, '--color-text-secondary', 'stroke-dasharray="1 3"');
      budget -= l.length; y += small ? 24 : 26;
    }
  });
  if (t > .96) s += text(W / 2, H - 16, '391 = 17 × 23, and 17 is between 2 and 19', small ? 17 : 19);
  return svg(s, small, H);
}

// ---------------------------------------------------------------------------
// Figure: the same loop over code, sound and image tokens (an illustration of
// order; the code tokens are the real Qwen2.5 tokenisation).
const codeTokens = ['def', ' is', '_even', '(n', '):↵', '   ', ' return', ' n', ' %', ' ', '2', ' ==', ' ', '0'];
function media(t, small) {
  const W = small ? 440 : 760, H = small ? 730 : 700;
  // The lanes are written one after another, one step at a time, so each step adds
  // one unit: a text token, a slice of audio (several codec tokens), an image token.
  const codeRun = phase(t, .04, .34), soundRun = phase(t, .38, .62), imageRun = phase(t, .66, .92);
  const n = 12, gridN = 6;
  const codeDone = Math.floor(codeRun * codeTokens.length + 1e-6), done = Math.floor(soundRun * n + 1e-6), cells = Math.floor(imageRun * gridN * gridN + 1e-6);
  let s = '';
  const lanes = small ? [50, 230, 470] : [50, 220, 450];
  // Code: tokens appended left to right, wrapping like text.
  s += text(small ? W / 2 : 30, lanes[0], 'Code: text tokens, one per step', 20, '--color-text', small ? 'middle' : 'start');
  let x = small ? 24 : 30, y = lanes[0] + 50;
  const maxX = small ? 416 : 730;
  codeTokens.forEach((tok, i) => {
    const label = tok === '   ' ? '3 spaces' : tok.replace(/ /g, '·');
    const w = chipWidth(label, 17);
    if (x + w > maxX) { x = small ? 24 : 30; y += 50; }
    if (i < codeDone) s += chip(x + w / 2, y, label, '--blue', { size: 17, filled: i === codeDone - 1 && codeRun < 1 });
    else s += `<rect x="${x}" y="${y - 15}" width="${w}" height="31" rx="15" fill="none" stroke="var(--color-rule-strong)" stroke-dasharray="3 5"/>`;
    x += w + 8;
  });
  // Sound: one column of codec tokens per short slice of audio, written slice by slice.
  const sy = lanes[1];
  s += text(small ? W / 2 : 30, sy, small ? 'Sound: several codec tokens per step' : 'Sound: codec tokens, several for each slice of audio', small ? 18 : 20, '--color-text', small ? 'middle' : 'start');
  const cw = small ? 30 : 56, cx0 = small ? 40 : 46;
  for (let i = 0; i < n; i++) {
    const cx = cx0 + i * cw, on = i < done, newest = on && i === done - 1 && soundRun < 1;
    // The slice's sound exists only once its tokens have been written.
    const amp = [10, 18, 26, 14, 30, 22, 8, 16, 28, 20, 12, 24][i];
    if (on) s += line(`M${cx - cw / 2 + 4} ${sy + 50}Q${cx - cw / 4} ${sy + 50 - amp} ${cx} ${sy + 50}T${cx + cw / 2 - 4} ${sy + 50}`, '--coral');
    for (let r = 0; r < 4; r++) {
      const cy = sy + 82 + r * 26;
      s += on ? `<rect x="${cx - cw / 2 + 4}" y="${cy - 9}" width="${cw - 8}" height="18" rx="4" fill="var(--coral)" fill-opacity="${.3 + .15 * ((i * 3 + r * 5) % 4)}" stroke="var(--coral)" stroke-width="${newest ? 1.6 : 0}"/>`
        : `<rect x="${cx - cw / 2 + 4}" y="${cy - 9}" width="${cw - 8}" height="18" rx="4" fill="none" stroke="var(--color-rule-strong)" stroke-dasharray="3 4"/>`;
    }
  }
  // Image: a grid of image tokens, filled in rows from the top left.
  const iy = lanes[2];
  s += text(small ? W / 2 : 30, iy, 'Image: image tokens, row by row', 20, '--color-text', small ? 'middle' : 'start');
  const cell = 30, gx = small ? W / 2 - gridN * cell / 2 : 46, gy = iy + 28;
  const shade = (r, c) => (r < 2 ? .4 : r < 4 ? .55 : .7) + ((r + c) % 2) * .12;
  for (let r = 0; r < gridN; r++) for (let c = 0; c < gridN; c++) {
    const k = r * gridN + c, on = k < cells, newest = on && k === cells - 1 && imageRun < 1;
    s += on ? `<rect x="${gx + c * cell + 2}" y="${gy + r * cell + 2}" width="${cell - 4}" height="${cell - 4}" rx="3" fill="var(--gold)" fill-opacity="${shade(r, c)}" stroke="var(--gold)" stroke-width="${newest ? 1.6 : 0}"/>`
      : `<rect x="${gx + c * cell + 2}" y="${gy + r * cell + 2}" width="${cell - 4}" height="${cell - 4}" rx="3" fill="none" stroke="var(--color-rule-strong)" stroke-dasharray="3 4"/>`;
  }
  if (!small) {
    const nx = gx + gridN * cell + 40;
    s += text(nx, gy + 66, 'The top rows are fixed before', 18, '--color-text-secondary', 'start');
    s += text(nx, gy + 92, 'any row below them is written', 18, '--color-text-secondary', 'start');
  }
  if (t > .94) s += text(W / 2, H - 16, 'Three kinds of token, each written after the ones before it', small ? 17 : 19);
  return svg(s, small, H);
}

// ---------------------------------------------------------------------------
// Figure: one request alone and in a batch of four, at 16-bit precision.
// Qwen2.5-0.5B-Instruct in bfloat16, greedy, "Write the first line of a short story
// about a lighthouse keeper." Scores are the model's logits at the sixth token.
const shared = ['In', ' the', ' quiet', ' town', ' of'];
const forks = [
  { label: 'Alone', scores: [['Wh', '9.6875'], ['Beacon', '9.6875']], pick: 'Wh', rest: 'Whistler, nestled between towering mountains and vast forests, lived a lighthouse keeper named Elias.' },
  { label: 'In a batch of four', scores: [['Beacon', '9.75'], ['Wh', '9.6875']], pick: 'Beacon', rest: 'Beaconwood, nestled between rolling hills and whispering woods, lived a lighthouse keeper named Elias.' },
];
function batch(t, small) {
  const W = small ? 440 : 760, H = small ? 700 : 470;
  let s = '';
  const tokenRun = phase(t, .04, .34), shownShared = Math.floor(tokenRun * shared.length + 1e-6);
  const rows = small ? [70, 380] : [60, 270];
  forks.forEach((f, r) => {
    const y = rows[r];
    s += text(small ? 24 : 30, y, f.label, 20, '--color-text', 'start');
    let x = small ? 24 : 30; const cy = y + 46;
    shared.forEach((tok, i) => {
      const label = tok.trim();
      const w = chipWidth(label, 17);
      if (i < shownShared) s += chip(x + w / 2, cy, label, '--blue', { size: 17 });
      x += w + 8;
    });
    // The scores for the sixth token, then the pick.
    const sc = phase(t, .38, .5);
    if (sc > 0) {
      const sx = small ? 24 : x + 14, sy = small ? cy + 54 : cy - 12;
      s += fade(text(sx, sy, 'Scores for the next token:', 17, '--color-text-secondary', 'start') +
        f.scores.map(([tok, v], k) => text(sx, sy + 26 + k * 24, `${tok}  ${v}`, 17, tok === f.pick && t > .55 ? '--color-text' : '--color-text-secondary', 'start')).join(''), ease(sc));
      if (t > .55) {
        const px = small ? 250 : x + 330, py = small ? sy + 38 : cy;
        s += chip(px, py, f.pick, '--teal', { filled: true, size: 17 });
      }
    }
    // The rest of the sentence, typed out.
    const typed = phase(t, .6, .92);
    if (typed > 0) {
      const lines = wrap(f.rest, small ? 40 : 66);
      const total = lines.reduce((n, l) => n + l.length, 0);
      let budget = Math.floor(total * typed), ly = small ? cy + 160 : cy + 82;
      for (const l of lines) { if (budget <= 0) break; s += text(small ? 24 : 30, ly, l.slice(0, budget), 17, '--color-text', 'start'); budget -= l.length; ly += 26; }
    }
  });
  if (t > .95) s += text(W / 2, H - 14, 'Same model, same request, same greedy choice', small ? 17 : 19);
  return svg(s, small, H);
}

export const scenes = {
  pick: makeScene('Five runs of the same request', 11000, pick,
    'A ruler from 0 to 1 is divided by the model’s probabilities for the first token of the reply: Green 32%, Blue 26%, Red 26%, Yellow 9% and all other tokens 8%. Sampling draws a random number for each run and takes the token whose stretch of the ruler it lands in. The five draws are 0.324 (Blue), 0.151 (Green), 0.651 (Red), 0.072 (Green) and 0.536 (Blue), so five runs of the same request give three different replies. Greedy choice ignores the random number and takes Green every time.',
    'The model gives the same probabilities on every run. Only the way the token is picked from them differs.',
    { ...actions([['sample', 'Sample'], ['greedy', 'Greedy']]),
      altFor: v => v === 'greedy'
        ? 'The ruler from 0 to 1 is divided by probability: Green 32%, Blue 26%, Red 26%, Yellow 9%, all other tokens 8%. Greedy choice takes the highest probability every time, so all five runs reply Green.'
        : 'The ruler from 0 to 1 is divided by probability: Green 32%, Blue 26%, Red 26%, Yellow 9%, all other tokens 8%. Five random numbers, 0.324, 0.151, 0.651, 0.072 and 0.536, land in Blue, Green, Red, Green and Blue, so the five runs reply Blue, Green, Red, Green, Blue.' }),
  settings: makeScene('One set of probabilities, reshaped by the settings', 9000, settings,
    settingsAlt('1.5:topp09'),
    'Choose a temperature and a cut-off. The bars start from the model’s probabilities, apply the temperature, then apply the cut-off.',
    { defaultVariant: '1.5:topp09', altFor: settingsAlt,
      choices: [
        { label: 'Temperature', value: '1.5', options: [{ value: '0', label: '0 (greedy)' }, { value: '0.5', label: '0.5' }, { value: '1', label: '1' }, { value: '1.5', label: '1.5' }] },
        { label: 'Cut-off', value: 'topp09', options: [{ value: 'none', label: 'None' }, { value: 'topk3', label: 'Top-k 3' }, { value: 'topp09', label: 'Top-p 0.9' }, { value: 'minp01', label: 'Min-p 0.1' }] },
      ] }),
  commit: makeScene('Yes or No first, then the explanation', 14000, commit,
    'Asked “Is 391 a prime number? Start your reply with Yes or No, then explain.”, the model gives No 64% and Yes 35% as the first token. Taking No, it continues: “No, 391 is not a prime number. It can be factored as 17 × 23.” Taking Yes, it continues: “Yes, 391 is a prime number.” and explains that it checked every integer from 2 up to the square root of 391, about 19.76, and that “391 is not divisible by any integer between 2 and 19”, which is false: 391 is 17 × 23.',
    'Greedy choice after each first token. The explanation follows whichever answer was picked; the false claims are underlined.'),
  batch: makeScene('The same request, alone and in a batch', 12000, batch,
    'The small model, at 16-bit precision with greedy choice, writes the same five tokens alone and in a batch of four copies of the request: In the quiet town of. For the sixth token, run alone, Wh and Beacon both score 9.6875, and Wh is taken; the story continues “Whistler, nestled between towering mountains and vast forests”. In the batch, Beacon scores 9.75 and Wh 9.6875, so Beacon is taken and the story continues “Beaconwood, nestled between rolling hills and whispering woods”. Each version repeated exactly when run again the same way.',
    '16-bit precision, greedy choice. Scores are the model’s own, before softmax; in a tie, the token that comes first in the vocabulary wins. Each version came out the same every time it was run the same way.'),
  media: makeScene('The same loop for code, sound and images', 12000, media,
    'Three lanes are written one after another, one step at a time. Code is ordinary text tokens, one per step: def, is, _even, (n, the closing bracket with a colon and line break, three spaces, return with a space before it, n, %, a space, 2, ==, a space, 0. Sound is codec tokens, a column of several for each short slice of audio, written a slice per step; each slice’s sound appears only once its tokens are written. An image is a grid of image tokens written one per step, row by row from the top left, so the top rows are fixed before any row below them is written.',
    'An illustration of order. The code tokens are a real tokeniser’s, with · for a space and ↵ for a line break; the sound and image tokens stand for numbers from a codec or an image tokeniser.'),
};
