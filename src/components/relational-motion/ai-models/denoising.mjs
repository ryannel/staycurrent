// Figures for "Generating by removing noise". Every point drawn comes from the
// recorded runs of the toy flow model in denoising-data.mjs; the motion only
// shows order and cause.
import { text, line, svg, phase, ease, makeScene, arrowHead } from '../drawing.mjs';
import { actions } from '../foundations/core.mjs';
import { centres, sd, pairs, flow, reflow, estimates, guidance } from './denoising-data.mjs';

const RANGE = 3.6; // the plane shows −3.6 to 3.6 on each axis, room for runs that overshoot
const plane = (cx, cy, size) => { const k = size / (2 * RANGE); return { k, at: ([x, y]) => [cx + x * k, cy - y * k] }; };
const f = n => n.toFixed(1);
const disc = ([x, y], colour = '--blue', r = 3.2, opacity = 1) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="var(${colour})" opacity="${opacity}"/>`;
// Many small discs as one path of zero-length round-capped strokes, to keep the markup small.
const dots = (pts, colour = '--blue', r = 3, opacity = 1) => pts.length ? `<path d="${pts.map(([x, y]) => `M${f(x)} ${f(y)}h0`).join('')}" stroke="var(${colour})" stroke-width="${2 * r}" stroke-linecap="round" opacity="${opacity}"/>` : '';
const ringAt = ([x, y], colour = '--teal', r = 7, opacity = 1) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="2.2" opacity="${opacity}"/>`;
const poly = (pts, colour = '--color-rule-strong', extra = '') => pts.length > 1 ? line(`M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}`, colour, extra) : '';
const near = p => { for (let i = 0; i < centres.length; i++) if (Math.hypot(p[0] - centres[i][0], p[1] - centres[i][1]) < 3 * sd) return i; return -1; };
const onData = ends => ends.filter(p => near(p) >= 0).length;

// Word-wrapped notes, one block per line of thought.
function wrap(value, limit) {
  const out = []; let row = '';
  for (const word of String(value).split(' ')) { if (row && (row + ' ' + word).length > limit) { out.push(row); row = word; } else row += (row ? ' ' : '') + word; }
  return row ? [...out, row] : out;
}
let notesEnd = 0;
function notes(x, y, blocks, { size = 19, limit = 30, gap = 14, anchor = 'start' } = {}) {
  let s = '', yy = y;
  for (const { lines, opacity = 1, colour = '--color-text' } of blocks) {
    const rows = wrap(lines, limit);
    s += `<g opacity="${opacity}">` + rows.map((r, i) => text(x, yy + i * (size + 7), r, size, colour, anchor)).join('') + '</g>';
    yy += rows.length * (size + 7) + gap;
  }
  notesEnd = yy;
  return s;
}
// The drawing is as tall as the plane or the notes, whichever reaches lower.
const fit = (s, small, L) => svg(s, small, Math.ceil(Math.max(L.bottom, notesEnd) + 8));

// The six clusters of training data, as soft patches three spreads wide.
function clusters(P, { highlight = null, opacity = 1 } = {}) {
  return centres.map((c, i) => {
    const [x, y] = P.at(c), top = highlight && highlight.includes(i);
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(3 * sd * P.k)}" fill="var(${top ? '--blue' : '--stone'})" fill-opacity="${top ? .2 : .16}" stroke="var(${top ? '--blue' : '--color-rule-strong'})" stroke-width="1.2" opacity="${opacity}"/>`;
  }).join('');
}
const middle = P => { const [x, y] = P.at([0, 0]); return line(`M${x - 6} ${y}H${x + 6}M${x} ${y - 6}V${y + 6}`, '--color-text-secondary'); };
// Position along a recorded path (a list of points) at progress u in [0, 1].
function along(pts, u) {
  const s = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(s)), r = s - i;
  if (pts.length < 2) return pts[0];
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r];
}
const upto = (pts, u) => { const s = u * (pts.length - 1), i = Math.floor(s); return [...pts.slice(0, i + 1), along(pts, u)]; };

// Layouts: the plane on the left with notes on the right, or the plane above notes on phones.
const frame = small => small
  ? { W: 440, P: plane(220, 215, 390), nx: 28, ny: 440, limit: 40, size: 18, bottom: 420 }
  : { W: 760, P: plane(225, 238, 420), nx: 470, ny: 80, limit: 28, size: 19, bottom: 460 };

// Figure: how a training example is made, and what the model is asked to output.
const example = pairs.reduce((best, p) => Math.hypot(p.x0[0] - p.z[0], p.x0[1] - p.z[1]) > Math.hypot(best.x0[0] - best.z[0], best.x0[1] - best.z[1]) ? p : best);
const T = .6; // the noise level shown
function training(t, small) {
  const L = frame(small), P = L.P;
  const x0 = P.at(example.x0), z = P.at(example.z);
  const mix = [example.x0[0] * (1 - T) + example.z[0] * T, example.x0[1] * (1 - T) + example.z[1] * T];
  const xt = P.at(mix);
  let s = clusters(P);
  // Other training pairs, faint, at the end.
  const others = ease(phase(t, .84, .98));
  if (others > 0) pairs.forEach(p => { if (p !== example) s += `<g opacity="${(others * .55).toFixed(2)}">` + line(`M${f(P.at(p.x0)[0])} ${f(P.at(p.x0)[1])}L${f(P.at(p.z)[0])} ${f(P.at(p.z)[1])}`, '--color-rule-strong', 'stroke-dasharray="3 5"') + disc(P.at(p.x0), '--blue', 2.6) + disc(P.at(p.z), '--stone', 2.6) + '</g>'; });
  const a = ease(phase(t, .1, .18)), b = ease(phase(t, .26, .34)), c = ease(phase(t, .4, .55)), d = ease(phase(t, .6, .74));
  if (b > 0) s += `<g opacity="${b}">` + line(`M${f(x0[0])} ${f(x0[1])}L${f(z[0])} ${f(z[1])}`, '--color-rule-strong', 'stroke-dasharray="4 5"') + disc(z, '--stone', 6) + '</g>';
  if (a > 0) s += disc(x0, '--blue', 6, a);
  if (c > 0) { const m = [x0[0] + (xt[0] - x0[0]) * c, x0[1] + (xt[1] - x0[1]) * c]; s += ringAt(m, '--color-text', 6.5); }
  if (d > 0) {
    // The target: the direction from noise to the clean example, drawn from the mixed point.
    const dir = [x0[0] - z[0], x0[1] - z[1]], len = Math.hypot(...dir), reach = (Math.hypot(x0[0] - xt[0], x0[1] - xt[1]) - 12) * d;
    const tip = [xt[0] + dir[0] / len * (reach + 8), xt[1] + dir[1] / len * (reach + 8)];
    s += line(`M${f(xt[0] + dir[0] / len * 8)} ${f(xt[1] + dir[1] / len * 8)}L${f(tip[0])} ${f(tip[1])}`, '--teal', 'stroke-width="2.6"') + arrowHead(tip, dir, '--teal', 10);
  }
  s += notes(L.nx, L.ny, [
    { lines: 'Grey patches: where the training examples lie.' },
    { lines: 'Blue: one training example.', opacity: a },
    { lines: 'Grey dot: random noise.', opacity: b },
    { lines: 'Ring: the two mixed, 60% noise and 40% example. The model sees only this point and the noise level.', opacity: c },
    { lines: 'Green arrow: what it is trained to output, the direction from the noise to the example.', opacity: d },
    { lines: 'Training repeats this for a great many examples, noise draws and noise levels.', opacity: others },
  ], { limit: L.limit, size: L.size });
  return fit(s, small, L);
}

// Moving runs along recorded paths, with their trails, then every run's end point.
function runs(P, set, u, { colour = '--blue', trail = true, ends = true } = {}) {
  let s = '';
  if (trail) s += line(set.paths.map(p => 'M' + upto(p.map(P.at), u).map(q => `${f(q[0])} ${f(q[1])}`).join('L')).join(''), '--color-rule-strong', 'stroke-width="1.1" opacity=".75"');
  if (set.steps <= 5) s += dots(set.paths.flatMap(p => p.filter((q, i) => i > 0 && i < p.length - 1 && i / (p.length - 1) <= u + 1e-6).map(P.at)), '--color-text-secondary', 2);
  s += dots(set.paths.map(p => P.at(along(p, u))), colour, 3.4);
  if (ends && u >= 1) s += dots(set.end.map(P.at), colour, 2.6, .75);
  return s;
}

// Figure: generating, 60 runs from noise to the data.
function generate(t, small) {
  const L = frame(small), P = L.P;
  const set = flow[50], u = ease(phase(t, .12, .86)), done = t >= .9;
  let s = clusters(P) + runs(P, set, u, { ends: done });
  s += notes(L.nx, L.ny, [
    { lines: 'Each run starts at a random point: pure noise.' },
    { lines: 'At every step the model gives a direction, and the run moves a short way along it.', opacity: ease(phase(t, .1, .2)) },
    { lines: `50 steps later, ${onData(set.end)} of 300 runs have ended inside a patch of training data. 60 of the runs are drawn with their paths.`, opacity: done ? 1 : 0 },
  ], { limit: L.limit, size: L.size });
  return fit(s, small, L);
}

// Figure: where the model thinks each run will end, step by step.
const ESTEP = [0, 10, 20, 30, 50];
function estimate(t, small) {
  const L = frame(small), P = L.P;
  const u = ease(phase(t, .08, .9)), n = estimates[0].length - 1, step = Math.round(u * n);
  let s = clusters(P) + middle(P);
  estimates.forEach((run, r) => {
    const now = run.slice(0, step + 1);
    s += poly(now.map(q => P.at(q.x)), '--color-rule-strong', 'stroke-width="1.2"');
    s += poly(now.map(q => P.at(q.est)), '--teal', 'stroke-width="1.4" stroke-dasharray="3 4" opacity=".8"');
    s += line(`M${P.at(run[step].x).map(f).join(' ')}L${P.at(run[step].est).map(f).join(' ')}`, '--color-rule', 'stroke-width="1"');
    s += ringAt(P.at(run[step].est), '--teal', 7) + disc(P.at(run[step].x), '--blue', 3.6);
    // Step numbers along the first run's estimate, once it has passed them.
    if (r === 0) ESTEP.forEach((k, i) => { if (k <= step && k > 0 && k < 50) { const [x, y] = P.at(run[k].est); s += disc([x, y], '--teal', 3) + text(x - 10, y - 10, `step ${k}`, small ? 15 : 16, '--color-text-secondary', 'end'); } });
  });
  s += text(small ? 220 : P.at([0, 0])[0], small ? 24 : 26, `Step ${step} of 50`, small ? 18 : 19);
  s += notes(L.nx, L.ny, [
    { lines: 'Blue: where four runs are now.' },
    { lines: 'Green ring: the model’s estimate, at this step, of where the run will end.' },
    { lines: 'At first every estimate is the middle of all the data, where no example lies. By step 20 each has chosen a side; by step 30, a patch. The last steps settle the exact point.', opacity: ease(phase(t, .55, .7)) },
  ], { limit: L.limit, size: L.size });
  return fit(s, small, L);
}

// Figure: the same runs with fewer, longer steps.
const stepNames = { 50: '50 steps', 5: '5 steps', 2: '2 steps', 1: '1 step' };
function steps(t, small, v = '50') {
  const L = frame(small), P = L.P;
  const set = flow[v] ?? flow[50], u = ease(phase(t, .1, .8)), done = t >= .85;
  let s = clusters(P) + middle(P) + runs(P, set, u, { ends: done });
  const n = onData(set.end);
  s += notes(L.nx, L.ny, [
    { lines: `${stepNames[set.steps]}. Each step moves in a straight line along the direction the model gave at its start.` },
    { lines: `${n} of 300 runs end inside a patch of training data.`, opacity: done ? 1 : 0 },
    { lines: set.steps === 1 ? 'With one step, every run lands near the middle: the average of all the data, which looks like none of it.' : set.steps === 2 ? 'With two, most runs stop short of the patches.' : set.steps === 5 ? 'With five, most runs arrive, but some fall short.' : 'Small steps can follow the curve of each path.', opacity: done ? 1 : 0 },
  ], { limit: L.limit, size: L.size });
  return fit(s, small, L);
}

// Figure: straightening the paths by training on pairs the first model produced.
const straightSets = { flow50: [flow[50], 'Flow matching, 50 steps'], reflow50: [reflow[50], 'Straightened, 50 steps'], reflow1: [reflow[1], 'Straightened, 1 step'] };
function straight(t, small, v = 'flow50') {
  const L = frame(small), P = L.P;
  const [set, name] = straightSets[v] ?? straightSets.flow50, u = ease(phase(t, .1, .8)), done = t >= .85;
  let s = clusters(P) + runs(P, set, u, { ends: done });
  s += notes(L.nx, L.ny, [
    { lines: name + '.' },
    { lines: v === 'flow50' ? 'The first model: runs set off towards the middle, then bend towards a patch.' : 'A second model, trained on the start and end points of the first model’s runs: its paths are close to straight.' },
    { lines: `${onData(set.end)} of 300 runs end inside a patch.`, opacity: done ? 1 : 0 },
  ], { limit: L.limit, size: L.size });
  return fit(s, small, L);
}

// Figure: guidance towards the top three patches.
const TOP = [0, 1, 2];
function guided(t, small, v = '1') {
  const L = frame(small), P = L.P;
  const set = v === '0' ? flow[50] : guidance[v] ?? guidance[1], u = ease(phase(t, .1, .8)), done = t >= .85;
  let s = clusters(P, { highlight: TOP }) + runs(P, set, u, { ends: done });
  const counts = TOP.map(i => set.end.filter(p => near(p) === i).length), onTop = counts.reduce((a, b) => a + b, 0);
  if (done) TOP.forEach((i, j) => { const [x, y] = P.at(centres[i].map(v => v * .52)); s += text(x, y + 6, String(counts[j]), small ? 16 : 18); });
  s += notes(L.nx, L.ny, [
    { lines: v === '0' ? 'No condition: the model is not told which patches to aim for.' : `Condition: “top”. Guidance scale ${v}${v === '1' ? ', which is the conditional model as trained, with no extra push.' : '.'}` },
    { lines: `${onTop} of 300 runs end inside a top patch.`, opacity: done ? 1 : 0 },
    { lines: v === '0' ? 'The runs spread over all six patches.' : v === '1' ? 'They spread over all three.' : v === '4' ? 'Most crowd into the topmost patch, and the runs are pushed outwards.' : v === '8' ? 'Many overshoot the patches altogether.' : 'Every run overshoots: none ends where any training example lies.', opacity: done ? 1 : 0 },
  ], { limit: L.limit, size: L.size });
  return fit(s, small, L);
}

// Counts quoted in the article's prose, from the same recorded runs.
export const counts = {
  flow: Object.fromEntries(Object.entries(flow).map(([n, set]) => [n, onData(set.end)])),
  reflow: Object.fromEntries(Object.entries(reflow).map(([n, set]) => [n, onData(set.end)])),
  guidance: Object.fromEntries(Object.entries(guidance).map(([v, set]) => [v, TOP.map(i => set.end.filter(p => near(p) === i).length)])),
};
const ends = (set, top = false) => top ? TOP.map(i => set.end.filter(p => near(p) === i).length) : onData(set.end);
export const scenes = {
  training: makeScene('Making a training example', 10000, training,
    'Six patches mark where the training examples lie, evenly spaced around a circle. One example is picked from a patch, and one point of random noise is drawn. The two are mixed, 60% noise and 40% example, giving a point partway along the line between them. The model sees only that mixed point and the noise level. It is trained to output an arrow from the noise towards the example. Then the same is shown faintly for 29 more pairs of example and noise, which is what training repeats, at every noise level.',
    'A training pair in the toy model. Each training example is a point with two coordinates.'),
  generate: makeScene('Generating: from noise to the data', 10000, generate,
    `Runs start at random points scattered around the middle of the plane. At each of 50 steps, each run moves a short way in the direction the model gives. The paths curve outwards from the middle, and ${onData(flow[50].end)} of 300 runs end inside one of the six patches of training data, spread over all six.`,
    'Sixty runs of the trained toy model, drawn with their paths, then the end points of all 300.'),
  estimate: makeScene('Where the model expects each run to end', 11000, estimate,
    'Four runs, with the model’s estimate of each run’s end point at every step. At step 0 every estimate is at the middle of the plane, the average of all the training data, where no example lies. Two runs head right and two head left or down. By step 20 the estimates have moved most of the way out; the two right-hand runs have only just separated, one towards the upper right patch and one towards the lower right. By step 30 each estimate sits on a patch, and the last 20 steps only move it within the patch.',
    'The estimate is worked out from the model’s output at each step: where the run would land if it went straight along that direction to the end.'),
  steps: makeScene('Fewer, longer steps', 9000, steps,
    `The same 300 runs, from the same noise, with different numbers of steps. With 50 steps, ${ends(flow[50])} of 300 end inside a patch. With 5 steps, ${ends(flow[5])}. With 2 steps, ${ends(flow[2])}, most stopping short of the patches. With 1 step, none: every run lands near the middle, the average of all the data.`,
    'Same model, same starting noise; only the number of steps changes.',
    { ...actions([['50', '50 steps'], ['5', '5 steps'], ['2', '2 steps'], ['1', '1 step']]),
      altFor: v => ({
        50: `With 50 steps, the runs curve outwards and ${ends(flow[50])} of 300 end inside a patch of training data.`,
        5: `With 5 steps, each a straight segment, ${ends(flow[5])} of 300 runs end inside a patch; the others fall short.`,
        2: `With 2 steps, ${ends(flow[2])} of 300 runs end inside a patch. The first step takes every run towards the middle; most stop short of the patches.`,
        1: 'With 1 step, every run goes straight to the middle of the plane, the average of all the training data, and none ends inside a patch.',
      })[v] }),
  straight: makeScene('Straightening the paths', 9000, straight,
    `The flow-matching model’s paths bend: runs start towards the middle, then turn towards a patch. With 50 steps, ${ends(flow[50])} of 300 runs end inside a patch, but with 1 step none do. A second model, trained on the start and end points of the first model’s runs, has nearly straight paths. With 1 step, ${ends(reflow[1])} of 300 of its runs end inside a patch; with 50 steps, ${ends(reflow[50])}.`,
    'The straightened model was trained on pairs of start and end points produced by the first model, a procedure called reflow.',
    { ...actions([['flow50', 'Flow matching, 50 steps'], ['reflow50', 'Straightened, 50 steps'], ['reflow1', 'Straightened, 1 step']]),
      altFor: v => ({
        flow50: `The flow-matching model’s paths curve: runs set off towards the middle, then bend towards a patch. With 50 steps, ${ends(flow[50])} of 300 end inside a patch.`,
        reflow50: `The straightened model’s paths are close to straight lines from the starting noise to a patch. With 50 steps, ${ends(reflow[50])} of 300 end inside a patch.`,
        reflow1: `With a single step, the straightened model still sends ${ends(reflow[1])} of 300 runs into a patch. The first model, with one step, sent none.`,
      })[v] }),
  guidance: makeScene('Guidance towards a condition', 9000, guided,
    '',
    'The top three patches, in blue, are the ones the label “top” was trained on. The numbers just below them count the runs that end in each.',
    { ...actions([['0', 'No condition'], ['1', 'Scale 1'], ['4', 'Scale 4'], ['8', 'Scale 8'], ['16', 'Scale 16']]), defaultVariant: '1',
      altFor: v => {
        const set = v === '0' ? flow[50] : guidance[v], [right, top, left] = ends(set, true), all = right + top + left;
        return v === '0'
          ? `Without a condition, the runs spread over all six patches; ${all} of 300 end in the top three (${left}, ${top} and ${right}, left to right).`
          : `With the condition “top” and guidance scale ${v}, ${all} of 300 runs end inside a top patch: ${left} in the left, ${top} in the topmost and ${right} in the right.${v === '4' ? ' The runs are pushed outwards, away from the bottom patches.' : v === '8' ? ' Many runs overshoot past the patches, away from the middle.' : v === '16' ? ' Every run overshoots past the patches; none ends where training data lies.' : ''}`;
      } }),
};
// The guidance scene's default description is its scale-1 description.
scenes.guidance.alt = scenes.guidance.altFor('1');
