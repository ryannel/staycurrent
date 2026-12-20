#!/usr/bin/env node
// Drives a Stay Current commission from plan review to finished batches. See README.md.
//
//   node scripts/authoring/run.mjs init   <commission-dir>
//   node scripts/authoring/run.mjs status <commission-dir>
//   node scripts/authoring/run.mjs next   <commission-dir>
//   node scripts/authoring/run.mjs prompt <commission-dir> <key> <job>
//   node scripts/authoring/run.mjs run    <commission-dir> [--once] [--no-commit]
//   node scripts/authoring/run.mjs decide <commission-dir> <key> retry|another-round|accept --note "…"
//   node scripts/authoring/run.mjs scope  <commission-dir>
import { writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { loadCommission, loadState, saveJson, initialEntities, extendScope } from './lib/commission.mjs';
import { runCommission, readyJobs, advanceAll } from './lib/scheduler.mjs';
import { createExecutors, sh } from './lib/executors.mjs';
import { buildJob } from './lib/jobs.mjs';
import { decide } from './lib/machine.mjs';
import { renderStatus } from './lib/report.mjs';

const [cmd, dir, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((a) => a.startsWith('--')));
const positional = rest.filter((a, i) => !a.startsWith('--') && rest[i - 1] !== '--note');
const noteAt = rest.indexOf('--note');
const note = noteAt >= 0 ? rest[noteAt + 1] : null;

if (!cmd || !dir) {
  console.error('Usage: run.mjs init|status|next|prompt|run|decide|scope <commission-dir> …');
  process.exit(2);
}

const commission = loadCommission(dir);
const { config, plan, paths } = commission;
const now = () => new Date().toISOString();
const exec = createExecutors(commission);

function writeState(state) {
  state.updated = now();
  saveJson(paths.stateFile, state);
  mkdirSync(dirname(paths.statusFile), { recursive: true });
  writeFileSync(paths.statusFile, renderStatus(state, plan, config));
}

// The state file is written after every change; commits (and pushes, if configured) are
// throttled to commitEveryMinutes, except for merges, escalations, decisions and stops.
let lastCommit = 0;
const pending = [];
const important = /done|escalated|stopped|decided|scope|initialise/;

async function save(state, message, record) {
  if (record) {
    const { key, job, round, phase, outcome } = record;
    const file = join(paths.recordsDir, key.replace('@', '_'), `${phase}-${round}-${job.replace(':', '-')}${outcome.ok ? '' : '-failed'}.json`);
    saveJson(file, outcome.ok ? { job, round, phase, at: now(), cost: outcome.cost ?? 0, report: outcome.data } : { job, round, phase, at: now(), cost: outcome.cost ?? 0, error: outcome.error });
  }
  writeState(state);
  if (!config.commit || flags.has('--no-commit')) return;
  pending.push(message);
  const due = Date.now() - lastCommit >= (config.commitEveryMinutes ?? 0) * 60e3;
  if (!due && !important.test(message)) return;
  const subject = `authoring: ${message}`.slice(0, 200);
  const body = pending.length > 1 ? `\n\nSince the last commit:\n${pending.map((m) => `- ${m}`).join('\n')}`.slice(0, 4000) : '';
  pending.length = 0;
  lastCommit = Date.now();
  await exec.mainLock(async () => {
    cpSync(paths.liveDir, paths.committedDir, { recursive: true });
    await sh('git', ['add', '--', paths.commissionDir], { cwd: paths.root });
    const staged = await sh('git', ['diff', '--cached', '--quiet', '--', paths.commissionDir], { cwd: paths.root });
    // Commit only the commission folder, whatever else happens to be staged.
    if (staged.code === 0) return;
    await sh('git', ['commit', '-q', '-m', subject + body + (exec.trailer ? `\n\n${exec.trailer}` : ''), '--', paths.commissionDir], { cwd: paths.root });
    if (config.push) {
      const branch = await exec.branch();
      for (let i = 0; i < 4; i++) {
        if ((await sh('git', ['push', '-q', 'origin', branch], { cwd: paths.root, timeoutMs: 120e3 })).code === 0) break;
        await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
      }
    }
  });
}

function requireState() {
  const state = loadState(commission);
  if (!state) { console.error(`No state yet: run "init ${dir}" first.`); process.exit(1); }
  return state;
}

switch (cmd) {
  case 'init': {
    if (loadState(commission) && !flags.has('--force')) { console.error('Already initialised; use "scope" to add work, or --force to start again.'); process.exit(1); }
    const state = { created: now(), cost: 0, entities: initialEntities(plan, config) };
    await save(state, 'initialise the commission');
    console.log(`Initialised ${Object.keys(state.entities).length} pieces of work. Status: ${join(paths.committedDir, 'STATUS.md')}`);
    break;
  }
  case 'scope': {
    const state = requireState();
    const added = extendScope(state, plan, config);
    await save(state, `scope extended: ${added.join(', ') || 'nothing new'}`);
    console.log(added.length ? `Added ${added.join(', ')}` : 'Nothing new in scope.');
    break;
  }
  case 'status': {
    const state = requireState();
    console.log(renderStatus(state, plan, config));
    break;
  }
  case 'next': {
    const state = requireState();
    advanceAll(state, now());
    const jobs = readyJobs(state, plan, config);
    console.log(jobs.length ? jobs.map((j) => `${j.key}\t${j.job}\tround ${j.round}`).join('\n') : 'Nothing can start.');
    break;
  }
  case 'prompt': {
    const state = requireState();
    const [key, job] = positional;
    const e = state.entities[key];
    if (!e) { console.error(`Unknown key ${key}`); process.exit(1); }
    console.log(buildJob({ key, job, stage: e.stage, round: e.round || 1, phase: e.phase }, state, commission).prompt);
    break;
  }
  case 'decide': {
    const state = requireState();
    const [key, action] = positional;
    if (!state.entities[key] || !action || !note) { console.error('Usage: decide <dir> <key> retry|another-round|accept --note "the owner\'s words"'); process.exit(2); }
    state.entities[key] = decide(state.entities[key], action, note, now());
    await save(state, `owner decided ${action} for ${key}`);
    console.log(`${key}: ${state.entities[key].stage}`);
    break;
  }
  case 'run': {
    const state = requireState();
    await runCommission({
      state, plan, config, execute: exec.execute, save, now, once: flags.has('--once'),
      log: (m) => console.log(`${now().slice(11, 19)} ${m}`),
    });
    console.log(`Stopped: ${state.stopped.reason}. Spent $${state.cost.toFixed(2)}. Status: ${join(paths.committedDir, 'STATUS.md')}`);
    break;
  }
  default:
    console.error(`Unknown command ${cmd}`);
    process.exit(2);
}
