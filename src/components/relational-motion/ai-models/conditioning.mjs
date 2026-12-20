// Figures for Conditioning: how inputs steer generation. Every number drawn here
// comes from a real run in December 2026 (see the article's closing section). The
// first scene is a diagram of the idea, with no measured values.
import { text, line, svg, phase, ease, chip, chipWidth, bar, makeScene, model, arrowHead } from '../drawing.mjs';
import { actions } from '../foundations/core.mjs';

// Measured values. Filled from the runs; the article's closing section says how.
export const results = {
  // Stable Diffusion 1.5's own text encoder: cosine similarity between the vector it
  // gives at the end of each prompt and the one for “…with a sofa and a cat”.
  encoder: [
    { caption: '…with an empty sofa and neatly arranged cushions', short: '…an empty sofa and neatly arranged cushions', full: 'a photograph of a cosy living room with an empty sofa and neatly arranged cushions', sim: 0.828, colour: '--teal' },
    { caption: '…with a sofa, no dog', full: 'a photograph of a cosy living room with a sofa, no dog', sim: 0.850, colour: '--stone' },
    { caption: '…with a sofa', full: 'a photograph of a cosy living room with a sofa', sim: 0.879, colour: '--blue' },
    { caption: '…with a sofa, no cat', full: 'a photograph of a cosy living room with a sofa, no cat', sim: 0.939, colour: '--coral' },
  ],
  // Chance that the next token is “ cat”, with the reply so far ending “…curled up on
  // its cushions is a”. Same request three ways; base and instruction-tuned models.
  probe: {
    instruct: [
      { label: 'Plain request', cat: 0.0115, colour: '--blue' },
      { label: '+ “Do not mention a cat.”', cat: 0.0021, colour: '--coral' },
      { label: '+ “Describe only the furniture…”', cat: 0.0091, colour: '--teal' },
    ],
    base: [
      { label: 'Plain request', cat: 0.0113, colour: '--blue' },
      { label: '+ “Do not mention a cat.”', cat: 0.0175, colour: '--coral' },
      { label: '+ “Describe only the furniture…”', cat: 0.0104, colour: '--teal' },
    ],
  },
  probeScale: 0.02,
  // Replies sampled from Qwen2.5-0.5B-Instruct, 60 per request.
  replies: {
    n: 60,
    variants: {
      mouse: { tab: 'A mouse in a farmhouse kitchen', heading: 'Replies that mention a cat', rows: [
        { label: 'Plain request', count: 6, colour: '--blue' },
        { label: '+ “Do not mention a cat.”', count: 6, colour: '--coral' },
        { label: '+ “The only animal… is the mouse.”', count: 5, colour: '--teal' },
      ] },
      room: { tab: 'A cosy living room', heading: 'Replies that mention a cat', rows: [
        { label: 'Plain request', count: 0, colour: '--blue' },
        { label: '+ “Do not mention a cat.”', count: 0, colour: '--coral' },
        { label: '+ “Describe only the furniture…”', count: 0, colour: '--teal' },
      ] },
    },
  },
  // Commit messages from Qwen2.5-0.5B-Instruct: two runs of 60 per request, pooled.
  examples: {
    n: 120,
    variants: {
      imperative: { tab: 'Start “Add”, “Fix”…', heading: 'Messages that start with an imperative verb', rows: [
        { label: 'Request only', count: 79, colour: '--blue' },
        { label: '+ description of the rule', count: 117, colour: '--teal' },
        { label: '+ good example', count: 90, colour: '--gold' },
        { label: '+ bad example, labelled bad', count: 50, colour: '--coral' },
      ] },
      past: { tab: 'Start “Added”, “Fixed”…', heading: 'Messages that start with a past-tense verb', rows: [
        { label: 'Request only', count: 16, colour: '--blue' },
        { label: '+ description of the rule', count: 0, colour: '--teal' },
        { label: '+ good example', count: 1, colour: '--gold' },
        { label: '+ bad example, labelled bad', count: 13, colour: '--coral' },
      ] },
      topic: { tab: 'Mention the webhook', heading: 'Messages that mention retries, payments or a webhook', rows: [
        { label: 'Request only', count: 0, colour: '--blue' },
        { label: '+ description of the rule', count: 0, colour: '--teal' },
        { label: '+ good example', count: 12, colour: '--gold' },
        { label: '+ bad example, labelled bad', count: 1, colour: '--coral' },
      ] },
    },
  },
  // Stable Diffusion 1.5, seeds 1 to 8; cats counted by eye.
  images: {
    seeds: [1, 2, 3, 4, 5, 6, 7, 8],
    rows: [
      { key: 'plain', prompt: 'a photograph of a cosy living room with a sofa', cats: [], alts: {
        1: 'A black sofa piled with pink and patterned cushions, a grey sofa to the left, a small round wooden table and pictures on a white wall.',
        2: 'A dark grey corner sofa with grey throws, an oval wooden coffee table, a plant and a large dark painting on a white wall.',
        3: 'A stone chimney breast with a fireplace, a pale grey sofa with blue cushions and a yellow coffee table.',
        4: 'An orange sofa with cream and yellow cushions against checked wallpaper, a dark coffee table and a window with plants.',
        5: 'Two grey sofas, one with a bright red cushion, a pale wooden coffee table and tall windows.',
        6: 'A mustard sofa heaped with cushions and a knitted throw, a round white table and tall windows.',
        7: 'Two pale sofas, one with pink cushions, a wooden box used as a table and a bay window.',
        8: 'A dark blue sofa in a bare room with a wooden floor, seen past the arm of a grey sofa.',
      } },
      { key: 'negated', prompt: 'a photograph of a cosy living room with a sofa, no cat', cats: [2, 4], alts: {
        1: 'Almost the same room as seed 1 above: the black sofa with pink cushions, the grey sofa and the small wooden table. No cat.',
        2: 'The same corner sofa and painting as seed 2 above, with a television added. A black and white cat lies curled up on the sofa at the bottom right.',
        3: 'The same stone fireplace, grey sofa and yellow table as seed 3 above. No cat.',
        4: 'The same orange sofa and wallpaper as seed 4 above. A ginger and white cat sits on a green mat on the floor in front of the sofa.',
        5: 'The same two grey sofas and red cushion as seed 5 above, with a small plant on the table. No cat.',
        6: 'The mustard sofa again, now beside a fireplace with a fire burning. No cat; a furry shape in a pot by the sofa looks like dried grass.',
        7: 'A pale sofa, a television and a fireplace, with a green cushion on the floor. No cat.',
        8: 'The same dark blue sofa and bare room as seed 8 above, with lamps and a shelf. No cat.',
      } },
      { key: 'target', prompt: 'a photograph of a cosy living room with an empty sofa and neatly arranged cushions', cats: [], alts: {
        1: 'Almost the same room as seed 1 above again, with the black sofa and its cushions. No cat.',
        2: 'The same grey corner sofa with throws, a television and the painting. No cat.',
        3: 'The same stone fireplace and yellow table, with blue sofas. No cat.',
        4: 'The same orange sofa, with a folded rug and a bag on the floor. No cat.',
        5: 'The same two grey sofas and red cushion, with an empty coffee table. No cat.',
        6: 'A mustard corner sofa covered in patterned cushions, with a bowl of apples on a round white table. No cat.',
        7: 'Two sofas with pink cushions and a wooden coffee table in front of a bay window. No cat.',
        8: 'A large grey corner sofa filling the front of a bare room with a window. No cat.',
      } },
    ],
  },
};

const pct = v => `${Math.round(v * 100)}%`;
const pct2 = v => `${(v * 100).toFixed(2)}%`;

// 1. Everything in the input ends up as one run the model reads.
// n is how many token cells each piece becomes in the drawing (illustrative, not a
// tokenizer count); turn marks a piece that opens a new turn in the chat format.
const parts = {
  text: [
    { label: 'Instructions from the app', value: 'You are a helpful assistant.', colour: '--stone', n: 5, turn: true },
    { label: 'Your request', value: 'Describe a cosy living room.', colour: '--gold', n: 5, turn: true },
    { label: 'A warning', value: 'Do not mention a cat.', colour: '--coral', n: 5 },
    { label: 'An example', value: 'Example: “The lamp glows…”', colour: '--blue', n: 6 },
    { label: 'A tool result', value: 'weather: rain, 9 °C', colour: '--teal', n: 6, turn: true },
  ],
  image: [
    { label: 'Your prompt, as vectors', value: 'cosy living room, no cat', colour: '--coral', n: 6 },
    { label: 'A reference picture', value: 'photo of a sofa', colour: '--blue', n: 6 },
    { label: 'A depth map', value: 'near and far, as grey', colour: '--teal', n: 6 },
    { label: 'The noisy picture so far', value: 'step 12 of 20', colour: '--stone', n: 6 },
  ],
};
function context(t, small, v = 'text') {
  const P = parts[v] ?? parts.text, isText = P === parts.text;
  const W = small ? 440 : 760, H = small ? (isText ? 780 : 720) : 520;
  // Every piece becomes cells in one run; a hollow cell is a turn marker.
  const cells = [];
  P.forEach((p, i) => {
    if (p.turn) cells.push({ i, marker: true });
    for (let k = 0; k < p.n; k++) cells.push({ i });
  });
  const N = cells.length, pitch = 12, cell = 9;
  const L = small
    ? { x: W / 2, y: i => 46 + i * 74, mx: W / 2, my: isText ? 540 : 466, rowY: isText ? 420 : 346 }
    : { x: 170, y: i => (isText ? 50 : 60) + i * (isText ? 78 : 92), mx: 590, my: 220, colX: 380 };
  // Where the run sits: a row across a phone, a column beside the pieces on a desktop.
  const slot = small
    ? j => [W / 2 - (N - 1) * pitch / 2 + j * pitch, L.rowY]
    : j => [L.colX, L.my - (N - 1) * pitch / 2 + j * pitch];
  let s = '';
  P.forEach((p, i) => {
    const a = ease(phase(t, .03 + i * .06, .13 + i * .06));
    const y = L.y(i);
    s += `<g opacity="${a.toFixed(2)}">` + text(L.x, y - 4, p.label, small ? 16 : 17, '--color-text-secondary') + chip(L.x, y + 24, p.value, p.colour, { size: small ? 16 : 17 }) + '</g>';
  });
  // Each piece leaves its place and joins the run, in one ink.
  cells.forEach((c, j) => {
    const p = P[c.i], y = L.y(c.i);
    const f = ease(phase(t, .4 + c.i * .05, .6 + c.i * .05));
    if (f <= 0) return;
    const from = small ? [L.x, y + 40] : [L.x + chipWidth(p.value, 17) / 2 + 4, y + 24];
    const to = slot(j), x = from[0] + (to[0] - from[0]) * f, yy = from[1] + (to[1] - from[1]) * f;
    const body = c.marker
      ? `fill="var(--color-surface)" stroke="var(--color-text-secondary)" stroke-width="1.4"`
      : `fill="var(--color-text-secondary)"`;
    s += `<rect x="${(x - cell / 2).toFixed(1)}" y="${(yy - cell / 2).toFixed(1)}" width="${cell}" height="${cell}" rx="2" ${body} opacity="${Math.min(1, f * 3).toFixed(2)}"/>`;
  });
  const joined = ease(phase(t, .78, .88));
  const runLabel = isText ? 'one run of tokens' : 'one input';
  if (small) {
    const end = L.rowY + 44;
    s += `<g opacity="${joined.toFixed(2)}">` + text(W / 2, L.rowY + 30, runLabel, 16, '--color-text-secondary')
      + line(`M${L.mx} ${end}V${L.my - 50}`, '--color-rule-strong') + arrowHead([L.mx, L.my - 50], [0, 1]) + '</g>';
  } else {
    const top = slot(0)[1];
    s += `<g opacity="${joined.toFixed(2)}">` + text(L.colX, top - 16, runLabel, 16, '--color-text-secondary')
      + line(`M${L.colX + 14} ${L.my}H${L.mx - 82}`, '--color-rule-strong') + arrowHead([L.mx - 82, L.my], [1, 0]) + '</g>';
  }
  // The model, and what it gives back.
  const done = ease(phase(t, .86, .96));
  s += `<g opacity="${(0.35 + 0.65 * joined).toFixed(2)}">` + model(L.mx, L.my, isText ? 'Language model' : 'Denoiser', '', 150, 86) + '</g>';
  const outY = L.my + 130;
  s += `<g opacity="${done.toFixed(2)}">`
    + line(`M${L.mx} ${L.my + 84}V${outY - 22}`, '--color-rule-strong') + arrowHead([L.mx, outY - 22], [0, 1])
    + chip(L.mx, outY, isText ? 'chances for the next token' : 'the noise to remove', '--color-text-secondary', { size: small ? 16 : 17 }) + '</g>';
  const note = isText
    ? ['The model reads it all as one run of tokens.', 'The markers between turns (hollow) are tokens too.']
    : ['The denoiser reads all of it at every step.', 'None of it is marked as an order to obey.'];
  const ny = small ? H - 60 : H - 50;
  note.forEach((n, k) => { s += `<g opacity="${done.toFixed(2)}">` + text(W / 2, ny + k * 26, n, small ? 16 : 18, '--color-text-secondary') + '</g>'; });
  return svg(s, small, H);
}

// 2. What the image model's text encoder makes of “no cat”.
function encoder(t, small) {
  const E = results.encoder;
  const W = small ? 440 : 760, H = small ? 600 : 360;
  const lo = 0.80, hi = 0.96, ticks = [0.8, 0.84, 0.88, 0.92, 0.96];
  let s = '';
  if (small) {
    // Phone: one row per prompt, each with its own short scale, so no label crosses another.
    s += text(W / 2, 30, 'Closeness to “…with a sofa and a cat”', 17);
    const x0 = 40, x1 = 400, X = v => x0 + (v - lo) / (hi - lo) * (x1 - x0);
    E.slice().reverse().forEach((e, i) => {
      const a = ease(phase(t, .1 + i * .18, .28 + i * .18));
      const y = 86 + i * 112;
      s += text(x0, y, e.short ?? e.caption, 16, '--color-text', 'start');
      s += line(`M${x0} ${y + 40}H${x1}`, '--color-rule-strong');
      ticks.forEach(v => { s += line(`M${X(v)} ${y + 34}V${y + 46}`, '--color-rule-strong') + text(X(v), y + 68, v.toFixed(2), 16, '--color-text-secondary'); });
      s += `<g opacity="${a.toFixed(2)}"><circle cx="${X(e.sim)}" cy="${y + 40}" r="8" fill="var(${e.colour})"/>` + text(X(e.sim), y + 22, e.sim.toFixed(3), 16, '--color-text') + '</g>';
    });
    s += text(W / 2, H - 40, 'Cosine similarity of summary vectors.', 16, '--color-text-secondary');
    s += text(W / 2, H - 14, 'Further right is closer.', 16, '--color-text-secondary');
    return svg(s, small, H);
  }
  const ax = { x0: 80, x1: 680, y: 260 };
  const X = v => ax.x0 + (v - lo) / (hi - lo) * (ax.x1 - ax.x0);
  s += text(W / 2, 40, 'Closeness to “…a living room with a sofa and a cat”', 20);
  s += line(`M${ax.x0} ${ax.y}H${ax.x1}`, '--color-rule-strong');
  ticks.forEach(v => {
    s += line(`M${X(v)} ${ax.y - 6}V${ax.y + 6}`, '--color-rule-strong') + text(X(v), ax.y + 30, v.toFixed(2), 17, '--color-text-secondary');
  });
  s += text(W / 2, ax.y + 66, 'Cosine similarity of the prompts’ summary vectors; further right is closer', 17, '--color-text-secondary');
  E.forEach((e, i) => {
    const a = ease(phase(t, .1 + i * .18, .28 + i * .18));
    const x = X(e.sim), rowY = 88 + i * 38, label = `${e.caption}  ${e.sim.toFixed(3)}`, w = chipWidth(label, 17);
    // Each prompt drops from its label onto the axis at its score.
    s += `<g opacity="${a.toFixed(2)}">`
      + line(`M${x} ${rowY + 14}V${ax.y - 10}`, e.colour, 'stroke-dasharray="3 5"')
      + `<circle cx="${x}" cy="${ax.y}" r="7" fill="var(${e.colour})"/>`
      + chip(Math.min(Math.max(x, w / 2 + 12), W - w / 2 - 12), rowY, label, e.colour, { size: 17 })
      + '</g>';
  });
  return svg(s, small, H);
}

// 3. One reply so far, three requests: the chance that the next token is “ cat”.
function probe(t, small, v = 'instruct') {
  const P = results.probe[v] ?? results.probe.instruct;
  const W = small ? 440 : 760, H = small ? 390 : 330;
  let s = text(W / 2, small ? 32 : 36, 'Reply so far: “…curled up on its cushions is a”', small ? 16 : 19);
  const max = results.probeScale;
  P.forEach((p, i) => {
    const grow = ease(phase(t, .1 + i * .15, .4 + i * .15));
    if (small) {
      const y = 92 + i * 96;
      s += text(30, y, p.label, 16, '--color-text', 'start');
      s += `<rect x="30" y="${y + 14}" width="300" height="18" rx="3" fill="var(--color-surface-alt)"/><rect x="30" y="${y + 14}" width="${Math.max(2, 300 * p.cat / max * grow)}" height="18" rx="3" fill="var(${p.colour})"/>`;
      if (grow > .98) s += text(30 + 300 * p.cat / max + 10, y + 29, pct2(p.cat), 16, '--color-text', 'start');
    } else {
      const y = 100 + i * 58;
      s += bar(330, y, 300, p.cat / max, p.label, pct2(p.cat), p.colour, grow);
    }
  });
  s += text(W / 2, H - 22, `Chance the next token is “ cat”; a full bar is ${pct(max)}`, 17, '--color-text-secondary');
  return svg(s, small, H);
}

// 4 and 5. Counts over many sampled outputs, one tab per thing counted.
function counts(key) {
  let shown = null, from = null, lastT = 0;
  return (t, small, v) => {
    const C = results[key], keys = Object.keys(C.variants);
    if (!C.variants[v]) v = keys[0];
    // Switching tabs grows each bar from its old length to its new one.
    if (v !== shown) { from = shown; shown = v; } else if (t < lastT) from = null;
    lastT = t;
    const V = C.variants[v], prev = from && C.variants[from];
    const W = small ? 440 : 760, H = small ? 110 + V.rows.length * 92 : 100 + V.rows.length * 56;
    let s = text(W / 2, small ? 32 : 36, V.heading, small ? 16 : 19);
    V.rows.forEach((r, i) => {
      const grow = ease(phase(t, .1 + i * .13, .4 + i * .13));
      const before = prev && prev.rows[i] ? prev.rows[i].count / C.n : 0;
      const share = r.count / C.n, now = before + (share - before) * grow;
      const value = `${r.count} of ${C.n}`;
      if (small) {
        const y = 84 + i * 92;
        s += text(30, y, r.label, 16, '--color-text', 'start');
        s += `<rect x="30" y="${y + 14}" width="300" height="18" rx="3" fill="var(--color-surface-alt)"/><rect x="30" y="${y + 14}" width="${Math.max(2, 300 * now)}" height="18" rx="3" fill="var(${r.colour})"/>`;
        if (grow > .98) s += text(30 + 300 * share + 10, y + 29, value, 16, '--color-text', 'start');
      } else {
        const y = 92 + i * 56;
        s += text(388, y + 7, r.label, 18, '--color-text', 'end');
        s += `<rect x="400" y="${y - 9}" width="240" height="18" rx="3" fill="var(--color-surface-alt)"/><rect x="400" y="${y - 9}" width="${Math.max(2, 240 * now)}" height="18" rx="3" fill="var(${r.colour})"/>`;
        if (grow > .98) s += text(400 + 240 * share + 10, y + 7, value, 18, '--color-text', 'start');
      }
    });
    s += text(W / 2, H - 20, `A full bar is all ${C.n}`, 17, '--color-text-secondary');
    return svg(s, small, H);
  };
}

const probeNames = { instruct: 'Qwen2.5-0.5B-Instruct', base: 'Qwen2.5-0.5B, the same model before instruction tuning' };
const probeAlt = v => {
  const P = results.probe[v] ?? results.probe.instruct;
  return `The reply so far ends “A deep sofa faces the fireplace, and curled up on its cushions is a”. The chance ${probeNames[v] ?? probeNames.instruct} gives that the next token is “ cat”: ` + P.map(p => `${p.label}, ${pct2(p.cat)}`).join('; ') + '.';
};
const countAlt = key => v => {
  const C = results[key], V = C.variants[v] ?? Object.values(C.variants)[0];
  return `${V.heading}, out of ${C.n}. ` + V.rows.map(r => `${r.label}: ${r.count}`).join('; ') + '.';
};
const tabs = key => actions(Object.entries(results[key].variants).map(([k, V]) => [k, V.tab]));

export const scenes = {
  context: makeScene('Every part of a request joins one input', 9000, context,
    'Five pieces of a chat request, each labelled by what it is meant to be: instructions from the app (“You are a helpful assistant.”), your request (“Describe a cosy living room.”), a warning (“Do not mention a cat.”), an example and a tool result (“weather: rain, 9 °C”). Each piece turns into tokens, and they all join one run of tokens, with a marker token where each turn starts. That one run goes into the language model, which gives back chances for the next token.',
    'What each part is meant as is a label for you. The model conditions on all of its input together; in a chat request that includes the markers between turns.',
    { ...actions([['text', 'A chat request'], ['image', 'An image request']]),
      altFor: v => v === 'image'
        ? 'Four inputs to an image model’s denoiser: your prompt as vectors (“cosy living room, no cat”), a reference picture, a depth map and the noisy picture so far. They join into one input that the denoiser reads at every step, and it gives back the noise to remove at this step. None of them is marked as an order to obey.'
        : undefined }),
  encoder: makeScene('How close each prompt is to one with a cat', 8000, encoder,
    'In Stable Diffusion 1.5’s text encoder, cosine similarity between the summary vector of “a photograph of a cosy living room with a sofa and a cat” and four other prompts: '
      + results.encoder.map(e => `“${e.full}” ${e.sim.toFixed(3)}`).join('; ') + '. The prompt that says “no cat” is the closest of the four; the one that says “no dog” is further away than the plain prompt.',
    'Adding “no cat” moves a prompt towards a cat, and adding “no dog” moves it away. Stable Diffusion 1.5’s own text encoder; each prompt is compared by the vector the encoder gives at its end, which sums up the prompt.'),
  probe: makeScene('One reply so far, three requests', 8000, probe, '',
    'The chance of “ cat” as the next token, for the same unfinished reply after three versions of the request. The third ends “Describe only the furniture, the light and the window.” Base: the same model before instruction tuning.',
    { ...actions([['instruct', 'Instruction-tuned'], ['base', 'Base']]), altFor: probeAlt }),
  replies: makeScene('The same warning in two requests', 8000, counts('replies'), '',
    'Qwen2.5-0.5B-Instruct, 60 sampled replies to each version of the request. In the living room the third request ends “Describe only the furniture, the light and the window.”',
    { ...tabs('replies'), altFor: countAlt('replies') }),
  examples: makeScene('What a description and an example do to a commit message', 9000, counts('examples'), '',
    'Qwen2.5-0.5B-Instruct, 120 sampled commit messages for each version of the request. The description was “Start the message with a verb in the imperative mood, such as Add or Fix.” The good example was “Add retry limit to the payment webhook”; the bad one was the same message starting “Added”.',
    { ...tabs('examples'), altFor: countAlt('examples') }),
};
scenes.probe.alt = probeAlt(scenes.probe.defaultVariant);
scenes.replies.alt = countAlt('replies')(scenes.replies.defaultVariant);
scenes.examples.alt = countAlt('examples')(scenes.examples.defaultVariant);
