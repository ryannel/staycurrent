// Figures for the AI models overview. The probabilities are from a real run of
// Qwen2.5-0.5B-Instruct on CPU in December 2026 (see the article's closing section);
// the motion itself only shows order and cause.
import { text, line, path, travel, svg, phase, ease, chip, chipWidth, model, bar, makeScene, arrowHead } from '../drawing.mjs';
import { actions } from '../foundations/core.mjs';

// A brief arrival ring on the model as the input reaches it.
const flash = (t, at, [x, y]) => { const p = phase(t, at, at + .08); return p > 0 && p < 1 ? `<rect x="${x - 75 - 12 * p}" y="${y - 43 - 12 * p}" width="${150 + 24 * p}" height="${86 + 24 * p}" rx="${12 + 6 * p}" fill="none" stroke="var(--blue)" stroke-width="1.5" opacity="${(1 - p) * .6}"/>` : ''; };
const pct = p => p >= .995 ? '99%' : p < .01 ? '<1%' : `${Math.round(p * 100)}%`;

// Top four candidates at each pass. "[end]" is the model's end-of-reply token.
const runs = {
  likely: [
    { pick: 0, cands: [['unique', .36], ['remove', .2201], ['` (backtick)', .1246], ['"d', .0518]] },
    { pick: 0, cands: [['_list', .441], ['_elements', .4073], ['_items', .0706], ['_t', .0128]] },
    { pick: 0, cands: [['[end]', .7086], ['_function', .0713], ['new line', .036], ['two new lines', .013]] },
  ],
  remove: [
    { pick: 1, cands: [['unique', .36], ['remove', .2201], ['` (backtick)', .1246], ['"d', .0518]] },
    { pick: 0, cands: [['_duplicates', .9839], ['_duplicate', .005], ['Duplicates', .0043], ['_re', .0027]] },
    { pick: 0, cands: [['[end]', .9492], ['new line', .0149], ['two new lines', .0058], ['_function', .0055]] },
  ],
};
const replyText = { likely: 'unique_list', remove: 'remove_duplicates' };
// The real prompt is 50 tokens: 24 of chat wrapper (system line and turn marker), then
// the message's 21 tokens, then 5 more of wrapper that open the assistant's turn.
const wrapperBefore = 24, inputLength = 50;
const messageStart = [['S', 50], ['uggest', 3799]];
// Each chosen token joins the input as its vocabulary number.
const tokenIds = { unique: 9587, _list: 2019, remove: 5399, _duplicates: 75051 };

function textRequest(t, small, v = 'likely') {
  const run = runs[v] ?? runs.likely;
  const W = small ? 440 : 760, H = small ? 680 : 440;
  const left = small ? 30 : 62, rowY = small ? 72 : 78;
  // Phones continue the input on a second line, as wrapped text would.
  const addY = small ? 152 : rowY;
  const M = small ? [250, 300] : [200, 270];
  const bars = small ? { x: 210, w: 170, y: 480, gap: 36, title: 440 } : { x: 520, w: 170, y: 246, gap: 40, title: 204 };
  const start = i => .05 + i * .3;
  const leave = i => start(i) + .18, land = i => start(i) + .27;
  const added = run.filter((pass, i) => pass.cands[pass.pick][0] !== '[end]' && t >= land(i)).length;
  let s = text(small ? W / 2 : left, small ? 30 : 34, `The input: ${inputLength + added} tokens`, small ? 20 : 21, '--color-text', small ? 'middle' : 'start');
  // The input: the wrapper that comes first, the message's first tokens, then the rest.
  let x = left;
  const put = (tok, under, colour, opts = {}) => {
    const w = chipWidth(tok, 18);
    s += chip(x + w / 2, rowY, tok, colour, { size: 18, ...opts }) + text(x + w / 2, rowY + 40, under, 16, '--color-text-secondary');
    x += w + 10;
  };
  put(`${wrapperBefore} tokens`, 'chat wrapper', '--color-rule-strong');
  messageStart.forEach(([tok, id]) => put(tok, String(id), '--blue'));
  const rest = `… ${inputLength - wrapperBefore - messageStart.length} more`;
  s += text(x + 2, rowY + 6, rest, 18, '--color-text-secondary', 'start');
  const appendX = small ? left : x + 2 + rest.length * 18 * .56 + 18;
  // Where each chosen token goes: onto the end of the input.
  const slots = [];
  let ax = appendX;
  run.forEach(pass => { const [tok] = pass.cands[pass.pick]; const w = chipWidth(tok, 18); slots.push([ax + w / 2, addY]); ax += w + 10; });
  if (small) {
    s += line(`M60 ${bars.title - 14}V${addY + 52}`, '--color-rule-strong', 'stroke-dasharray="5 6"') + arrowHead([60, addY + 50], [0, -1]);
  } else {
    const from = [bars.x + 40, bars.title - 26], to = [appendX + 50, rowY + 50];
    s += line(`M${from[0]} ${from[1]}Q${from[0]} ${to[1] + 10} ${to[0]} ${to[1]}`, '--color-rule-strong', 'stroke-dasharray="5 6"') + arrowHead(to, [to[0] - from[0], -12]);
  }
  // Input to model, model to the probabilities.
  const into = [M[0], small ? addY + 60 : rowY + 58], top = [M[0], M[1] - 46];
  s += path(into, top) + arrowHead(top, [0, 1], '--color-text-secondary');
  if (!small) {
    const a = [M[0] + 78, M[1]], b = [bars.x - 136, bars.y + 44];
    s += path(a, b, -20, '--color-text-secondary') + arrowHead(b, [b[0] - (a[0] + b[0]) / 2, b[1] - ((a[1] + b[1]) / 2 - 20)], '--color-text-secondary');
  }
  s += model(...M, 'Model', '494 million weights', 150, 86);
  s += text(small ? W / 2 : bars.x + 30, bars.title, 'Chance of each next token', 20);

  let current = -1;
  run.forEach((pass, i) => { if (t >= start(i) + .08) current = i; });
  // Each pass: the whole input goes in, the bars grow, one token is chosen.
  run.forEach((pass, i) => {
    const a = start(i);
    s += travel(t, a, a + .07, into, top, '--blue');
    s += flash(t, a + .07, M);
  });
  if (current >= 0) {
    const pass = run[current], grow = ease(phase(t, start(current) + .08, start(current) + .16));
    pass.cands.forEach(([tok, p], k) => {
      const chosen = k === pass.pick && t >= start(current) + .17;
      s += bar(bars.x, bars.y + k * bars.gap, bars.w, p, tok, pct(p), chosen ? '--teal' : '--stone', grow);
    });
  }
  // The chosen token moves from the bars onto the end of the input. The end token stops the loop instead.
  run.forEach((pass, i) => {
    const [tok] = pass.cands[pass.pick];
    if (tok === '[end]') return;
    const from = [bars.x - 60, bars.y + pass.pick * bars.gap], target = slots[i];
    if (t >= leave(i) && t < land(i)) {
      const e = ease(phase(t, leave(i), land(i)));
      s += chip(from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e, tok, '--teal', { filled: true, size: 18 });
    } else if (t >= land(i)) {
      s += chip(...target, tok, '--teal', { filled: true, size: 18 }) + text(target[0], addY + 40, String(tokenIds[tok]), 16, '--color-text-secondary');
    }
  });
  const outcome = `give “${replyText[v] ?? replyText.likely}”`;
  if (t > .93) s += small ? text(W / 2, H - 44, 'Three passes, stopping at [end],', 19) + text(W / 2, H - 16, outcome, 19)
    : text(W / 2, H - 14, `Three passes, stopping at [end], ${outcome}`, 21);
  return svg(s, small, H);
}

// One circuit, walked at a steady pace: from point to point, in order.
function along(points, u) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let d = u * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i]) { const f = d / lengths[i]; return [points[i][0] + (points[i + 1][0] - points[i][0]) * f, points[i][1] + (points[i + 1][1] - points[i][1]) * f]; }
    d -= lengths[i];
  }
  return points.at(-1);
}
const disc = (p, colour) => `<circle cx="${p[0]}" cy="${p[1]}" r="9" fill="var(${colour})"/>`;

function loops(t, small) {
  const W = small ? 440 : 760, H = small ? 740 : 560;
  const L = small ? {
    textIn: [220, 78], textM: [220, 178], textOut: [220, 282], textLoop: 412, textLabel: 330,
    imgPrompt: [118, 448], imgIn: [322, 448], imgM: [220, 542], imgOut: [220, 636], imgLoop: 412, imgLabel: 712,
    heads: [[W / 2, 30, 'The text request'], [W / 2, 400, 'The image request']],
  } : {
    textIn: [110, 120], textM: [330, 120], textOut: [560, 120], textLabel: 228,
    imgPrompt: [110, 385], imgIn: [110, 440], imgM: [330, 412], imgOut: [560, 412], imgLabel: 522,
    heads: [[24, 34, 'The text request'], [24, 318, 'The image request']],
  };
  let s = L.heads.map(([x, y, label]) => text(x, y, label, 21, '--color-text', small ? 'middle' : 'start')).join('');
  const passes = 3, steps = 30;
  const textCircuit = small
    ? [L.textIn, L.textM, L.textOut, [L.textLoop, L.textOut[1]], [L.textLoop, L.textIn[1]], L.textIn]
    : [L.textIn, L.textM, L.textOut, [L.textOut[0], 190], [L.textIn[0], 190], L.textIn];
  const imgCircuit = small
    ? [L.imgIn, L.imgM, L.imgOut, [L.imgLoop, L.imgOut[1]], [L.imgLoop, L.imgIn[1]], L.imgIn]
    : [L.imgIn, L.imgM, L.imgOut, [L.imgOut[0], 486], [L.imgIn[0], 486], L.imgIn];
  // Each node as a box, so paths and moving discs can stop at its edge.
  const chipBox = (p, label) => { const w = chipWidth(label, 19) / 2 + 4; return [p[0] - w, p[1] - 21, p[0] + w, p[1] + 21]; };
  const modelBox = p => [p[0] - 69, p[1] - 39, p[0] + 69, p[1] + 39];
  const boxes = [chipBox(L.textIn, 'Tokens'), modelBox(L.textM), chipBox(L.textOut, 'Probabilities'),
    chipBox(L.imgPrompt, 'Prompt vectors'), chipBox(L.imgIn, 'Noisy numbers'), modelBox(L.imgM), chipBox(L.imgOut, 'Noise estimate')];
  const hidden = p => boxes.some(([x0, y0, x1, y1]) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1);
  // A circuit's lines, with an arrowhead halfway along the visible part of each leg.
  const drawCircuit = c => {
    let out = line(`M${c.map(p => p.join(' ')).join('L')}`, '--color-rule-strong');
    c.slice(1).forEach((b, i) => {
      const a = c[i], at = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const open = Array.from({ length: 101 }, (_, k) => k / 100).filter(f => !hidden(at(f)));
      if (open.length < 8) return;
      out += arrowHead(at((open[0] + open.at(-1)) / 2 + .03), [b[0] - a[0], b[1] - a[1]]);
    });
    return out;
  };
  s += drawCircuit(textCircuit) + drawCircuit(imgCircuit);
  // The prompt feeds every step but is not part of the loop.
  if (!small) {
    const a = [L.imgPrompt[0] + 80, L.imgPrompt[1]], c = [L.imgM[0] - 120, L.imgPrompt[1]], b = [L.imgM[0] - 70, L.imgM[1] - 12];
    s += line(`M${a.join(' ')}Q${c.join(' ')} ${b.join(' ')}`, '--color-rule-strong') + arrowHead(b, [b[0] - c[0], b[1] - c[1]]);
  } else {
    const a = [L.imgPrompt[0], L.imgPrompt[1] + 18], c = [L.imgPrompt[0], L.imgM[1] - 10], b = [L.imgM[0] - 76, L.imgM[1] - 10];
    s += line(`M${a.join(' ')}Q${c.join(' ')} ${b.join(' ')}`, '--color-rule-strong') + arrowHead(b, [b[0] - c[0], b[1] - c[1]]);
  }
  s += model(...L.textM, '', '', 130, 70) + model(...L.imgM, '', '', 130, 70);
  s += text(L.textM[0] + (small ? -118 : 0), L.textM[1] + (small ? 7 : -48), 'Model', 20, '--color-text', small ? 'end' : 'middle');
  s += text(L.imgM[0] + (small ? -118 : 0), L.imgM[1] + (small ? 7 : -48), 'Model', 20, '--color-text', small ? 'end' : 'middle');
  s += chip(...L.textIn, 'Tokens', '--blue') + chip(...L.textOut, 'Probabilities', '--color-text-secondary');
  s += chip(...L.imgPrompt, 'Prompt vectors', '--blue') + chip(...L.imgIn, 'Noisy numbers', '--coral') + chip(...L.imgOut, 'Noise estimate', '--color-text-secondary');
  // The text circuit runs three times; the image circuit runs thirty.
  const run = phase(t, .04, .92);
  const textU = run * passes, imgU = run * steps;
  if (run > 0 && run < 1) {
    // A disc runs along the lines and disappears inside each node it passes through.
    const textAt = along(textCircuit, textU % 1), imgAt = along(imgCircuit, imgU % 1);
    if (!hidden(textAt)) s += disc(textAt, '--blue');
    if (!hidden(imgAt)) s += disc(imgAt, '--coral');
  }
  const pass = Math.min(passes, Math.floor(textU) + 1), step = Math.min(steps, Math.floor(imgU) + 1);
  const textLines = ['Pick one token, add it, run again', run >= 1 ? 'Stops at [end] after 3 passes' : `Pass ${pass}`];
  const imgLines = ['Remove some noise, run again', run >= 1 ? '30 steps, then a decoder makes pixels' : `Step ${step} of 30`];
  const tx = small ? W / 2 : 335, ix = small ? W / 2 : 335;
  s += text(tx, L.textLabel, textLines[0], 19) + text(tx, L.textLabel + 26, textLines[1], 19, '--color-text-secondary');
  s += text(ix, L.imgLabel - (small ? 26 : 0), imgLines[0], 19) + text(ix, L.imgLabel + (small ? 0 : 26), imgLines[1], 19, '--color-text-secondary');
  return svg(s, small, H);
}

const firstTokens = {
  without: [['Certainly', .4524], ['Sure', .2409], ['A', .0818], ['"', .0695], ['Here', .0467]],
  with: [['unique', .36], ['remove', .2201], ['` (backtick)', .1246], ['"d', .0518], ['ded', .0349]],
};
function conditioning(t, small) {
  const W = small ? 440 : 760, H = small ? 580 : 340;
  // The request as sent comes first; then the same request without its last sentence.
  const blocks = small
    ? [{ key: 'with', title: 'With “Reply with the name only.”', x: 160, y0: 78, ty: 36, colour: '--coral', a: .08 },
       { key: 'without', title: 'Without that sentence', x: 160, y0: 348, ty: 306, colour: '--blue', a: .5 }]
    : [{ key: 'with', title: 'With “Reply with the name only.”', x: 140, y0: 100, ty: 44, colour: '--coral', a: .08 },
       { key: 'without', title: 'Without that sentence', x: 510, y0: 100, ty: 44, colour: '--blue', a: .5 }];
  let s = '';
  blocks.forEach(b => {
    s += text(small ? W / 2 : b.x + 70, b.ty, b.title, 20);
    const grow = ease(phase(t, b.a, b.a + .3));
    firstTokens[b.key].forEach(([tok, p], k) => { s += bar(b.x, b.y0 + k * 40, 180, p, tok, pct(p), b.colour, grow); });
  });
  s += text(W / 2, H - 18, 'Chance of each first token; a full bar is 100%', small ? 18 : 19, '--color-text-secondary');
  return svg(s, small, H);
}

export const scenes = {
  text: makeScene('One reply, one token per pass', 12000, textRequest,
    'The input is 50 numbered tokens: 24 of chat wrapper, then the message, starting S (50) and uggest (3799), then the other 19 tokens of the message and 5 more of wrapper. On the first pass the model gives unique 36%, remove 22%, a backtick 12% and "d 5%. Taking the most likely token each time, unique (9587) goes on the end of the input, making 51 tokens; the next pass gives _list 44% against _elements 41%, and _list (2019) makes 52; the third pass gives the end-of-reply token 71%, and generation stops. The reply is unique_list. If remove is taken on the first pass instead, the next pass gives _duplicates at 98% and the end token at 95%, and the reply is remove_duplicates.',
    'Each pass reads the whole input and gives one probability for every token in the model’s vocabulary; the four most likely are shown. The chosen token goes on the end of the input and the model runs again, until it chooses the end-of-reply token.',
    { ...actions([['likely', 'Most likely token each time'], ['remove', 'Take “remove” first']]),
      altFor: v => v === 'remove'
        ? 'On the first pass the model gives unique 36% and remove 22%. Remove is taken and added to the end of the 50-token input. The next pass gives _duplicates 98%, which is added too; then the end-of-reply token 95%, so generation stops and the reply is remove_duplicates.'
        : 'On the first pass the model gives unique 36%, remove 22%, a backtick 12% and "d 5%. Unique is added to the end of the 50-token input, then _list at 44% (against _elements at 41%), then the end-of-reply token at 71% stops generation, so the reply is unique_list.' }),
  loops: makeScene('The same loop, run 3 times and 30 times', 12000, loops,
    'Two loops, each drawn with arrows showing its direction. In the text loop, tokens go into the model, which gives probabilities; one token is picked and added to the tokens, and the loop runs again until the end-of-reply token is picked, here after 3 passes. In the image loop, the prompt vectors and the noisy numbers go into the model, which estimates the noise; some is removed and the loop runs again, here for 30 steps, after which a decoder turns the numbers into pixels.',
    'Both requests run one learned function in a loop. Only what goes in and what comes out of each pass differ.'),
  conditioning: makeScene('One more sentence, a different first token', 9000, conditioning,
    'With the sentence “Reply with the name only.”, the reply’s first token is most likely unique (36%), then remove (22%), a backtick (12%), a quotation mark followed by d (5%) and ded (3%). Without the sentence, it is most likely Certainly (45%), then Sure (24%), A (8%), a quotation mark (7%) and Here (5%).',
    'The same model and the same question, with and without its last sentence. The tokens ded and "d (a quotation mark followed by d) are the starts of longer words.'),
};
