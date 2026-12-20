// Figures for "Pre-training, fine-tuning and preference training". Every probability
// and reply is from real runs of Qwen2.5 models on CPU in December 2026 (see the
// article's closing section); the motion itself only shows order and cause.
import { text, line, svg, phase, ease, chip, chipWidth, model, bar, makeScene, arrowHead, esc } from '../drawing.mjs';
import { actions } from '../foundations/core.mjs';

const pct = p => p === 0 ? '0%' : p >= .995 ? '100%' : p < .01 ? '<1%' : `${Math.round(p * 100)}%`;
const disc = (x, y, colour = '--blue', r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(${colour})"/>`;
// Code and model output, in the site's monospace face, with the same halo as labels.
const mono = (x, y, value, size = 16, colour = '--color-text', anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="var(${colour})" style="font:400 ${size}px var(--font-mono);white-space:pre;paint-order:stroke;stroke:var(--color-surface);stroke-width:4px;stroke-linejoin:round" xml:space="preserve">${esc(value)}</text>`;
// A row of chips from a left edge, with an arrow between chips where asked.
// On narrow layouts the row wraps before maxX; the row's line count is returned too.
function chipRow(x, y, items, size = 17, maxX = Infinity) {
  let s = '';
  const x0 = x;
  let lines = 1;
  items.forEach((item, i) => {
    const next = items[i + 1];
    const need = item === '→' ? 38 + (next ? chipWidth(next[0], size) : 0) : chipWidth(item[0], size);
    if (x > x0 && x + need > maxX) { x = x0; y += 50; lines += 1; if (item === '→') return; }
    if (item === '→') {
      s += line(`M${x + 2} ${y}H${x + 24}`, '--color-rule-strong') + arrowHead([x + 26, y], [1, 0]);
      x += 38;
      return;
    }
    const [value, colour = '--color-text-secondary', under = '', filled = false] = item;
    const w = chipWidth(value, size);
    s += chip(x + w / 2, y, value, colour, { size, filled });
    if (under) s += text(x + w / 2, y + 36, under, 15, '--color-text-secondary');
    x += w + 10;
  });
  return { s, lines };
}

// Figure 1: the stages, in order, with the kind of example each trains on and the
// behaviour it leaves. The examples are short stand-ins for real training data.
// Three exits mark the models people download: a base model after pre-training, an
// instruct model after preference training, and a reasoning model after the last stage.
const stages = [
  { name: 'Pre-training', after: 'Continues any text', exit: 'a base model', items: [['…from a list:'], '→', ['def', '--blue', 'next token']] },
  { name: 'Supervised fine-tuning', after: 'Answers in one format, then stops', items: [['User: name a function'], '→', ['unique_list', '--blue'], ['[end]', '--blue']] },
  { name: 'Preference training', after: 'Leans towards replies that were preferred', exit: 'an instruct model', items: [['unique_list', '--teal', 'preferred', true], ['Sure! Here are five…', '--coral', 'rejected']] },
  { name: 'Reinforcement learning on checkable tasks', short: 'RL on checkable tasks', after: 'Works a problem through to an answer that passes', items: [['17 × 24 = ?'], '→', ['… 408', '--blue'], '→', ['checked: right', '--teal', '', true]] },
];
// Each row's height comes from its content: chips can wrap on phones, and so can the
// behaviour line, so rows are laid out top to bottom rather than at fixed heights.
function stageRows(small) {
  const W = small ? 440 : 760, left = small ? 50 : 72, size = small ? 16 : 17;
  let y = 124;
  return stages.map(stage => {
    const yy = y;
    const { lines } = chipRow(left, yy + 20, stage.items, size, W - 16);
    const labelled = stage.items.some(item => item !== '→' && item[2]);
    const afterY = yy + 82 + (labelled ? 16 : 0) + (lines - 1) * 50;
    const words = `Afterwards: ${stage.after.toLowerCase()}`;
    // Phones wrap the longer behaviour lines after about 38 characters.
    const cut = small && words.length > 40 ? words.lastIndexOf(' ', 38) : -1;
    const exitY = stage.exit ? afterY + (cut > 0 ? 24 : 0) + 46 : 0;
    y = (exitY ? exitY + 12 : afterY + (cut > 0 ? 24 : 0)) + 78;
    return { stage, yy, afterY, words, cut, exitY };
  });
}
function stagesScene(t, small) {
  const W = small ? 440 : 760;
  const rows = stageRows(small);
  const endY = rows[rows.length - 1].afterY + (rows[rows.length - 1].cut > 0 ? 24 : 0) + 58;
  const H = endY + 40;
  const spine = small ? 26 : 40, left = small ? 50 : 72;
  const startY = 40;
  let s = line(`M${spine} ${startY + 14}V${endY - 16}`, '--color-rule-strong');
  s += text(left, startY + 7, 'Random weights', 20, '--color-text-secondary', 'start');
  // The model travels down the spine; each stage appears as the model reaches it.
  const travel = phase(t, .04, .9);
  const y = startY + (endY - startY) * ease(travel);
  rows.forEach(({ stage, yy, afterY, words, cut, exitY }) => {
    const arrive = (yy - 30 - startY) / (endY - startY);
    const shown = ease(phase(ease(travel), arrive - .04, arrive + .06));
    if (shown <= 0) return;
    let row = disc(spine, yy - 30, '--color-rule-strong', 5);
    row += text(left, yy - 24, small && stage.short ? stage.short : stage.name, 20, '--color-text', 'start');
    row += chipRow(left, yy + 20, stage.items, small ? 16 : 17, W - 16).s;
    row += cut > 0
      ? text(left, afterY, words.slice(0, cut), 17, '--color-text-secondary', 'start') + text(left, afterY + 24, words.slice(cut + 1), 17, '--color-text-secondary', 'start')
      : text(left, afterY, words, small ? 17 : 18, '--color-text-secondary', 'start');
    // An exit: a branch off the line to the kind of model you can stop with here.
    if (exitY) {
      const w = chipWidth(stage.exit, small ? 16 : 17);
      row += line(`M${spine} ${exitY}H${left - 6}`, '--color-rule-strong') + arrowHead([left - 4, exitY], [1, 0]);
      row += chip(left + 8 + w / 2, exitY, stage.exit, '--blue', { size: small ? 16 : 17, filled: true });
      row += text(left + 20 + w, exitY + 6, 'stop here', 16, '--color-text-secondary', 'start');
    }
    s += `<g opacity="${shown}">${row}</g>`;
  });
  if (travel < 1) s += disc(spine, y, '--blue', 10);
  const done = phase(t, .88, .96);
  s += `<g opacity="${done}">${disc(spine, endY, '--blue', 10)}${text(left, endY + 7, 'A reasoning model', 20, '--color-text', 'start')}</g>`;
  return svg(s, small, H);
}

// Figure 2: the same request, to the base model and the instruct model, as bare text
// and inside the chat template. Top four first tokens, then the most-likely-token reply.
const compare = {
  bare: {
    base: { cands: [['def', .2442], ['The', .0893], ['Here', .0555], ['Sure', .0323]], reply: ['def remove_duplicates(lst):', '    return list(set(lst))', '[end of text]'] },
    instruct: { cands: [['No', .1567], ['remove', .0785], ['two new lines', .0653], ['A', .0618]], reply: ['No need to explain.', 'list_unique() def list_unique(lst):', '    return list(set(lst))', '[end of text]'] },
  },
  chat: {
    base: { cands: [['Sure', .3768], ['Certainly', .0713], ['You', .0502], ['Yes', .0275]], reply: ["Sure, here's a Python function that", 'removes duplicates from a list:', '```python', 'def remove_duplicates(lst): …', '(no end after 60 tokens)'] },
    instruct: { cands: [['unique', .36], ['remove', .2201], ['` (backtick)', .1246], ['"d (quote + d)', .0518]], reply: ['unique_list', '[end]'] },
  },
};
function compareScene(t, small, v = 'chat') {
  const run = compare[v] ?? compare.chat;
  const W = small ? 440 : 760, H = small ? 860 : 470;
  const cols = small
    ? [{ key: 'base', title: 'Base model', x0: 24, y0: 0 }, { key: 'instruct', title: 'Instruct model', x0: 24, y0: 450 }]
    : [{ key: 'base', title: 'Base model', x0: 24, y0: 0 }, { key: 'instruct', title: 'Instruct model', x0: 404, y0: 0 }];
  let s = '';
  if (!small) s += line(`M${W / 2 + 6} 30V${H - 20}`, '--color-rule-strong');
  cols.forEach((c, k) => {
    const side = run[c.key];
    s += text(c.x0, c.y0 + 34, c.title, 21, '--color-text', 'start');
    s += text(c.x0, c.y0 + 64, 'Chance of each first token', 17, '--color-text-secondary', 'start');
    const grow = ease(phase(t, .05 + k * .08, .3 + k * .08));
    side.cands.forEach(([tok, p], i) => { s += bar(c.x0 + 136, c.y0 + 100 + i * 34, 150, p, tok, pct(p), '--blue', grow); });
    s += text(c.x0, c.y0 + 266, 'Its reply', 17, '--color-text-secondary', 'start');
    side.reply.forEach((l, i) => {
      const at = .4 + k * .2 + i * .04;
      const o = ease(phase(t, at, at + .05));
      if (o > 0) s += `<g opacity="${o}">${mono(c.x0, c.y0 + 300 + i * 26, l, 16, l.startsWith('[') || l.startsWith('(') ? '--color-text-secondary' : '--color-text')}</g>`;
    });
  });
  return svg(s, small, H);
}

// Figure 3: asked for a random number between 1 and 10. The instruct model was asked in
// its chat template, and its shares are computed probabilities of a bare-number reply.
// The base model, which doesn't answer in that template, continued a line in a story;
// its shares count the 216 of 400 sampled continuations that began with a number.
const numbers = {
  instruct: [.081, .011, .016, .024, .024, .014, .375, .214, .238, .004],
  base: [.019, .009, .088, .116, .176, .222, .176, .130, .051, .014],
};
function numbersScene(t, small, v = 'instruct') {
  const shares = numbers[v] ?? numbers.instruct;
  const W = small ? 440 : 760, H = small ? 450 : 410;
  const left = small ? 40 : 110, step = small ? 38 : 56, base = small ? 350 : 320, scale = small ? 600 : 560;
  const bw = small ? 26 : 36;
  let s = '';
  const grow = ease(phase(t, .1, .6));
  shares.forEach((p, i) => {
    const x = left + i * step, h = Math.max(1.5, p * scale * grow);
    s += `<rect x="${x - bw / 2}" y="${base - h}" width="${bw}" height="${h}" rx="3" fill="var(--blue)"/>`;
    s += text(x, base + 28, String(i + 1), 18);
    // A value label that would sit on the 10% line moves just above it.
    let ly = base - h - 10;
    if (Math.abs(ly - (base - .1 * scale)) < 18) ly = base - .1 * scale - 16;
    if (grow > .98) s += text(x, ly, pct(p), small ? 14 : 16, '--color-text');
  });
  // A fair pick would give every number 10%.
  const fy = base - .1 * scale, x0 = left - bw, x1 = left + 9 * step + bw;
  const key = small ? 20 : 24;
  s += `<g opacity="${ease(phase(t, .65, .8))}">${line(`M${x0} ${fy}H${x1}`, '--color-text-secondary', 'stroke-dasharray="5 6"')}${line(`M${key} 68H${key + 34}`, '--color-text-secondary', 'stroke-dasharray="5 6"')}${text(key + 44, 74, 'A fair pick: 10% each', 16, '--color-text-secondary', 'start')}</g>`;
  s += line(`M${x0} ${base}H${x1}`, '--color-rule-strong');
  s += text(W / 2, H - 18, 'The number in the reply', 17, '--color-text-secondary');
  s += text(small ? 20 : 24, 34, v === 'base' ? 'Base model, continuing a line in a story' : 'Instruct model, request in its chat template', small ? 18 : 20, '--color-text', 'start');
  return svg(s, small, H);
}

// Figure 4: what a small model is trained to match for the first token of the reply.
// The teacher is Qwen2.5-1.5B-Instruct; its own reply was "deduplicate_list".
const teacher = [['ded', .2558], ['` (backtick)', .2258], ['unique', .1601], ['" (quote)', .1458], ['remove', .1369]];
function distilScene(t, small, v = 'probs') {
  // Teacher, then the target it produces, then the student that is trained to match it.
  const W = small ? 440 : 760, H = small ? 820 : 400;
  const M = small ? [220, 96] : [100, 190];
  let s = model(...M, 'Teacher', 'larger model', 130, 86);
  const bx = small ? 190 : 370, by = small ? 320 : 120, gap = small ? 40 : 46, bw = small ? 170 : 160;
  s += text(small ? W / 2 : bx + 40, by - 50, v === 'reply' ? 'Target: the teacher’s reply' : 'Target: the teacher’s probabilities', 20);
  const a = small ? [220, 214] : [172, 190], b = small ? [220, by - 80] : [bx - 132, 190];
  s += line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, '--color-text-secondary') + arrowHead(b, small ? [0, 1] : [1, 0], '--color-text-secondary');
  const grow = ease(phase(t, .15, .55));
  teacher.forEach(([tok, p], i) => {
    const share = v === 'reply' ? (i === 0 ? 1 : 0) : p;
    s += bar(bx, by + i * gap, bw, share, tok, pct(share), '--blue', grow);
  });
  // The student arrives once the target is drawn.
  const st = ease(phase(t, .5, .65));
  const S = small ? [220, 600] : [686, 190];
  const c = small ? [220, by + 4 * gap + 24] : [bx + bw + 60, 190], d = small ? [220, S[1] - 50] : [S[0] - 66, 190];
  s += `<g opacity="${st}">${line(`M${c[0]} ${c[1]}L${d[0]} ${d[1]}`, '--color-text-secondary')}${arrowHead(d, small ? [0, 1] : [1, 0], '--color-text-secondary')}${model(...S, 'Student', 'smaller model', 120, 86, '--blue')}</g>`;
  const note = v === 'reply' ? ['The reply was “deduplicate_list”, so the', 'first token’s target is “ded” and nothing else'] : ['Every token gets a target: three ways to start', 'the name, and two ways to quote it'];
  const ny = small ? H - 60 : H - 48;
  s += `<g opacity="${ease(phase(t, .6, .75))}">${text(W / 2, ny, note[0], 17, '--color-text-secondary')}${text(W / 2, ny + 24, note[1], 17, '--color-text-secondary')}</g>`;
  return svg(s, small, H);
}

export const scenes = {
  stages: makeScene('From random weights to the model you use', 11000, stagesScene,
    'A model starts as random weights and passes through four stages in order. Pre-training: it learns to predict the next token of ordinary text, such as “def” after “…from a list:”; afterwards it continues any text, and stopping here gives a base model. Supervised fine-tuning: it learns from example conversations, such as a request to name a function answered with unique_list and an end marker; afterwards it answers in one format, then stops. Preference training: it learns from pairs of replies where one was preferred, such as unique_list preferred over “Sure! Here are five…”; afterwards it leans towards replies that were preferred, and stopping here gives an instruct model. Reinforcement learning on checkable tasks: it attempts problems such as 17 × 24 whose answers a program checks; afterwards it works a problem through to an answer that passes, and the result is a reasoning model.',
    'Each stage trains the same weights on a different kind of example, and a model can be released after more than one of them. The examples shown are short stand-ins for each kind of training data.'),
  compare: makeScene('One request, two models from the same weights', 11000, compareScene,
    '',
    'Qwen2.5-0.5B is the base model; Qwen2.5-0.5B-Instruct was trained from it. Both get the same request, either as bare text or inside the instruct model’s chat template, and the four most likely first tokens are shown.',
    { ...actions([['chat', 'Request in the chat template'], ['bare', 'Request as bare text']]),
      altFor: v => v === 'bare'
        ? 'The request sent as bare text, with no template. Base model: the most likely first token is def at 24%, then The 9%, Here 6% and Sure 3%; its reply is a function, def remove_duplicates(lst): return list(set(lst)), then its end-of-text token. Instruct model: the most likely first token is No at 16%, then remove 8%, two new lines 7% and A 6%; its reply is “No need to explain.” followed by list_unique() and a function, then its end-of-text token.'
        : 'The request inside the chat template. Base model: the most likely first token is Sure at 38%, then Certainly 7%, You 5% and Yes 3%; its reply begins “Sure, here’s a Python function that removes duplicates from a list:” and a code block with def remove_duplicates(lst), and it has not ended after 60 tokens. Instruct model: unique at 36%, remove 22%, a backtick 12% and a quotation mark followed by d 5%; its reply is unique_list, then the end marker.' }),
  numbers: makeScene('Asked for a random number between 1 and 10', 8000, numbersScene,
    '',
    'Each bar is a number’s share of the replies that pick a number. For the instruct model these are its own probabilities, and 95% of its probability went on such replies. The base model doesn’t answer in the chat template, so it continued “She picked” in a short story, 400 times; 216 of those continuations began with a number.',
    { ...actions([['instruct', 'Instruct model'], ['base', 'Base model']]),
      altFor: v => v === 'base'
        ? 'Base model, continuing “I asked my friend to pick a random number between 1 and 10. She picked”. Shares of the 216 continuations that began with a number: 1 is 2%, 2 is 1%, 3 is 9%, 4 is 12%, 5 is 18%, 6 is 22%, 7 is 18%, 8 is 13%, 9 is 5% and 10 is 1%. A fair pick would give each 10%; the base model spreads its picks over the middle numbers, with none above 22%.'
        : 'Instruct model, asked in its chat template. Shares: 1 is 8%, 2 is 1%, 3 is 2%, 4 is 2%, 5 is 2%, 6 is 1%, 7 is 38%, 8 is 21%, 9 is 24% and 10 is under 1%. A fair pick would give each 10%; the instruct model puts 83% on 7, 8 and 9.' }),
  distil: makeScene('What a small model learns from a teacher', 8000, distilScene,
    '',
    'Two ways to train a small model on a larger model’s work, shown for the first token of the reply to the function-naming request. The teacher here is Qwen2.5-1.5B-Instruct, chosen only to show what a teacher’s probabilities look like; its five most likely first tokens are shown.',
    { ...actions([['probs', 'Teacher’s probabilities'], ['reply', 'Teacher’s reply']]),
      altFor: v => v === 'reply'
        ? 'Trained on the teacher’s reply, deduplicate_list, the smaller student model’s target for the first token is ded at 100% and every other token at 0%.'
        : 'Trained on the teacher’s probabilities, the smaller student model’s target for the first token is ded 26%, a backtick 23%, unique 16%, a quotation mark 15% and remove 14%, with the rest spread over other tokens.' }),
};
// The written-out figure describes every variant, since it doesn't change with the tabs.
for (const scene of Object.values(scenes)) if (!scene.alt && scene.altFor) scene.alt = scene.actions.map(a => scene.altFor(a.value)).join(' ');
