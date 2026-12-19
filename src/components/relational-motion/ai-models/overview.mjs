// Figures for the AI models overview. The probabilities are from a real run of
// Qwen2.5-0.5B-Instruct on CPU in December 2026 (see the article's closing section);
// the motion itself only shows order and cause.
import { text, line, path, travel, svg, phase, ease, chip, chipWidth, model, bar, makeScene } from '../drawing.mjs';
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
const inputTokens = [['S', 50], ['uggest', 3799], ['a', 264], ['name', 829], ['for', 369], ['a', 264]];

function textRequest(t, small, v = 'likely') {
  const run = runs[v] ?? runs.likely;
  const W = small ? 440 : 760, H = small ? 720 : 520;
  const shown = small ? inputTokens.slice(0, 4) : inputTokens;
  const M = small ? [220, 190] : [200, 240];
  const bars = small ? { x: 210, w: 170, y: 380, gap: 36, title: 342 } : { x: 520, w: 170, y: 214, gap: 40, title: 172 };
  const reply = small ? { label: 548, y: 588 } : { label: 400, y: 440 };
  const left = small ? 62 : 72, rowY = small ? 72 : 78;
  let s = text(small ? W / 2 : left - 10, small ? 30 : 34, '50 tokens in, counting the chat wrapper', small ? 20 : 21, '--color-text', small ? 'middle' : 'start');
  // The input: tokens as chips, each with its number underneath.
  let x = left;
  shown.forEach(([tok, id]) => {
    const w = chipWidth(tok, 18);
    s += chip(x + w / 2, rowY, tok, '--blue', { size: 18 }) + text(x + w / 2, rowY + 40, String(id), 16, '--color-text-secondary');
    x += w + 10;
  });
  s += text(x + 4, rowY + 6, '… 44 more', 18, '--color-text-secondary', 'start');
  // The loop back from the reply to the input.
  const loopX = small ? 24 : 34;
  s += line(`M${left - 4} ${reply.y}H${loopX}V${rowY}H${left - 14}`, '--color-rule-strong', 'stroke-dasharray="5 6"');
  s += `<path d="M${left - 22} ${rowY - 6}L${left - 13} ${rowY}L${left - 22} ${rowY + 6}" fill="none" stroke="var(--color-rule-strong)" stroke-width="1.6"/>`;
  // Input to model, model to the probabilities.
  const into = [M[0], rowY + 58], top = [M[0], M[1] - 46];
  s += path(into, top);
  if (!small) s += path([M[0] + 78, M[1]], [bars.x - 140, bars.y + 50], -20, '--color-text-secondary');
  s += model(...M, 'Model', '494 million weights', 150, 86);
  s += text(small ? W / 2 : bars.x + 30, bars.title, 'Chance of each next token', 20);
  s += text(left, reply.label, 'Reply, one token per pass', 20, '--color-text', 'start');

  const start = i => .05 + i * .3;
  let current = -1;
  run.forEach((pass, i) => { if (t >= start(i) + .08) current = i; });
  // Motion for each pass: the whole input goes in, the bars grow, one token is chosen.
  run.forEach((pass, i) => {
    const a = start(i);
    if (i > 0) s += travel(t, a - .05, a, [loopX, reply.y], [loopX, rowY], '--teal');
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
  // The reply so far.
  let rx = left;
  run.forEach((pass, i) => {
    const [tok, p] = pass.cands[pass.pick];
    const w = chipWidth(tok, 19), target = [rx + w / 2, reply.y];
    const from = [bars.x - 60, bars.y + pass.pick * bars.gap];
    const leave = start(i) + .18, land = start(i) + .27;
    if (t >= leave && t < land) {
      const e = ease(phase(t, leave, land));
      s += chip(from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e, tok, '--teal', { filled: true });
    } else if (t >= land) {
      s += chip(...target, tok, '--teal', { filled: true }) + text(target[0], reply.y + 42, pct(p), 17, '--color-text-secondary');
    }
    rx += w + 10;
  });
  const outcome = `give “${replyText[v] ?? replyText.likely}”`;
  if (t > .93) s += small ? text(W / 2, H - 44, 'Three passes through the model', 19) + text(W / 2, H - 16, outcome, 19)
    : text(W / 2, H - 14, `Three passes through the model ${outcome}`, 21);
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
  const drawCircuit = c => line(`M${c.map(p => p.join(' ')).join('L')}`, '--color-rule-strong');
  s += drawCircuit(textCircuit) + drawCircuit(imgCircuit);
  if (!small) s += line(`M${L.imgPrompt[0] + 80} ${L.imgPrompt[1]}Q${L.imgM[0] - 120} ${L.imgPrompt[1]} ${L.imgM[0] - 70} ${L.imgM[1] - 12}`, '--color-rule-strong');
  else s += line(`M${L.imgPrompt[0]} ${L.imgPrompt[1] + 18}Q${L.imgPrompt[0]} ${L.imgM[1] - 10} ${L.imgM[0] - 76} ${L.imgM[1] - 10}`, '--color-rule-strong');
  s += model(...L.textM, '', '', 130, 70) + model(...L.imgM, '', '', 130, 70);
  s += text(L.textM[0] + (small ? -118 : 0), L.textM[1] + (small ? 7 : -48), 'Model', 20, '--color-text', small ? 'end' : 'middle');
  s += text(L.imgM[0] + (small ? -118 : 0), L.imgM[1] + (small ? 7 : -48), 'Model', 20, '--color-text', small ? 'end' : 'middle');
  s += chip(...L.textIn, 'Tokens', '--blue') + chip(...L.textOut, 'Probabilities', '--color-text-secondary');
  s += chip(...L.imgPrompt, 'Prompt vectors', '--blue') + chip(...L.imgIn, 'Noisy numbers', '--coral') + chip(...L.imgOut, 'Noise estimate', '--color-text-secondary');
  // The text circuit runs three times; the image circuit runs thirty.
  const run = phase(t, .04, .92);
  const textU = run * passes, imgU = run * steps;
  if (run > 0 && run < 1) {
    s += disc(along(textCircuit, textU % 1), '--blue');
    s += disc(along(imgCircuit, imgU % 1), '--coral');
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
  const blocks = small
    ? [{ key: 'without', title: 'Without the last sentence', x: 160, y0: 78, ty: 36, colour: '--blue', a: .08 },
       { key: 'with', title: 'With “Reply with the name only.”', x: 160, y0: 348, ty: 306, colour: '--coral', a: .5 }]
    : [{ key: 'without', title: 'Without the last sentence', x: 140, y0: 100, ty: 44, colour: '--blue', a: .08 },
       { key: 'with', title: 'With “Reply with the name only.”', x: 510, y0: 100, ty: 44, colour: '--coral', a: .5 }];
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
    'The message goes in as 50 numbered tokens, counting the wrapping the chat software adds; the first few are S (50), uggest (3799), a (264) and name (829). On the first pass the model gives unique 36%, remove 22%, a backtick 12% and "d 5%. Taking the most likely token each time gives unique, then _list (44%, against _elements at 41%), then the end-of-reply token (71%): the reply is unique_list. If remove is taken on the first pass instead, the next pass gives _duplicates at 98% and the end token at 95%, and the reply is remove_duplicates.',
    'Each pass reads the whole input and gives one probability for every token in the model’s vocabulary; the four most likely are shown. The chosen token is added to the input and the model runs again.',
    { ...actions([['likely', 'Most likely token each time'], ['remove', 'Take “remove” first']]),
      altFor: v => v === 'remove'
        ? 'On the first pass the model gives unique 36% and remove 22%. Remove is taken. The next pass gives _duplicates 98%, then the end-of-reply token 95%, so the reply is remove_duplicates after three passes.'
        : 'On the first pass the model gives unique 36%, remove 22%, a backtick 12% and "d 5%. Unique is taken, then _list at 44% (against _elements at 41%), then the end-of-reply token at 71%, so the reply is unique_list after three passes.' }),
  loops: makeScene('The same loop, run 3 times and 30 times', 12000, loops,
    'Two loops. In the text loop, tokens go into the model, which gives probabilities; one token is picked and added to the tokens, and the loop runs again until the end-of-reply token is picked, here after 3 passes. In the image loop, the prompt vectors and the noisy numbers go into the model, which estimates the noise; some is removed and the loop runs again, here for 30 steps, after which a decoder turns the numbers into pixels.',
    'Both requests run one learned function in a loop. Only what goes in and what comes out of each pass differ.'),
  conditioning: makeScene('One more sentence, a different first token', 9000, conditioning,
    'Without the sentence “Reply with the name only.”, the reply’s first token is most likely Certainly (45%), then Sure (24%), A (8%), a quotation mark (7%) and Here (5%). With the sentence, it is most likely unique (36%), then remove (22%), a backtick (12%), "d (5%) and ded (3%).',
    'The same model and the same question, with and without one extra sentence. Tokens such as “ded” and “"d” are the starts of longer words.'),
};
