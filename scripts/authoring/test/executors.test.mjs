import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, openSync, existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { sh, agentProcess, clearAgentFiles, leftoverProcesses, agentInvocation, parseAgentOutput } from '../lib/executors.mjs';
import { DEFAULTS, agentFor, loadPlan } from '../lib/commission.mjs';

test('a command that exits without reading its input does not throw', async () => {
  const runs = await Promise.all(Array.from({ length: 20 }, () => sh('true', [], { input: 'x'.repeat(1 << 20) })));
  assert.ok(runs.every((r) => r.code === 0));
});

test('an agent\'s output goes to files and comes back', async () => {
  const base = join(mkdtempSync(join(tmpdir(), 'authoring-')), 'job');
  const r = await agentProcess(base, 'sh', ['-c', 'cat > /dev/null; echo \'{"ok":1}\''], { input: 'prompt', timeoutMs: 10e3 });
  assert.equal(r.code, 0);
  assert.deepEqual(JSON.parse(r.stdout), { ok: 1 });
  clearAgentFiles(r.files);
  assert.ok(!existsSync(`${base}.out`) && !existsSync(`${base}.pid`));
});

test('an agent left running by an earlier driver is waited for and its result taken', async () => {
  const base = join(mkdtempSync(join(tmpdir(), 'authoring-')), 'job');
  // As an earlier driver would have left it: the agent writing to its file, its pid recorded.
  const child = spawn('sh', ['-c', 'sleep 1; echo \'{"from":"earlier"}\''], { stdio: ['ignore', openSync(`${base}.out`, 'w'), 'ignore'], detached: true });
  writeFileSync(`${base}.pid`, String(child.pid));
  child.unref();
  const r = await agentProcess(base, 'false', [], { timeoutMs: 60e3 });
  assert.equal(r.adopted, true);
  assert.deepEqual(JSON.parse(r.stdout), { from: 'earlier' });
});

test('leftover processes are those working in, or started from, the worktree', () => {
  const proc = mkdtempSync(join(tmpdir(), 'proc-'));
  const fake = (pid, cwd, cmd) => {
    mkdirSync(join(proc, String(pid)));
    symlinkSync(cwd, join(proc, String(pid), 'cwd'));
    writeFileSync(join(proc, String(pid), 'cmdline'), cmd.split(' ').join('\0'));
  };
  fake(101, '/w/ai-index', 'node astro.js preview --port 4399');
  fake(102, '/tmp', 'node /w/ai-index/node_modules/.bin/astro.js preview');
  fake(103, '/w/ai-index-two', 'node astro.js preview');
  fake(104, '/repo', 'node scripts/authoring/run.mjs run');
  assert.deepEqual(leftoverProcesses('/w/ai-index', proc).sort(), [101, 102]);
});

test('agentFor layers stage and exact-job overrides onto the default agent', () => {
  const cfg = {
    agent: { ...DEFAULTS.agent },
    agents: { ...DEFAULTS.agents, 'review:reader': { command: 'claude', model: 'sonnet' } },
  };
  assert.equal(agentFor(cfg, 'write').model, 'gemini-4-neon-high');
  assert.equal(agentFor(cfg, 'review:practitioner').model, 'gemini-4-carbon-high');
  assert.equal(agentFor(cfg, 'review:reader').command, 'claude');
  assert.equal(agentFor(cfg, 'review:reader').model, 'sonnet');
});

test('agentInvocation builds agy and claude command lines cleanly', () => {
  const schema = { type: 'object', required: ['ok'] };
  const agy = agentInvocation({ command: 'agy', model: 'gemini-4-neon-high', permissionMode: 'accept-edits' }, { prompt: 'Write it', schema });
  assert.equal(agy.cmd, 'agy');
  assert.equal(agy.input, '');
  assert.equal(agy.args[0], '-p');
  assert.equal(agy.args[1], 'Write it');
  assert.ok(agy.args.includes('--model') && agy.args.includes('gemini-4-neon-high'));
  assert.ok(agy.args.includes('--settings') && agy.args.includes('{"agentMode":"accept-edits"}'));
  assert.equal(agy.env.AGY_CLI_DISABLE_AUTO_UPDATE, 'true');
  assert.equal(agy.env.GEMINI_API_KEY, undefined);

  const claude = agentInvocation({ ...DEFAULTS.agent, command: 'claude', model: 'sonnet', permissionMode: 'acceptEdits' }, { prompt: 'Review it', schema, reviewer: true });
  assert.equal(claude.cmd, 'claude');
  assert.equal(claude.input, 'Review it');
  assert.ok(claude.args.includes('--disallowedTools'));
});

test('parseAgentOutput handles agy and claude envelopes', () => {
  const agyOk = parseAgentOutput({ command: 'agy' }, JSON.stringify({ status: 'SUCCESS', response: '{"ok":true}', structured_output: { ok: true }, usage: { input_tokens: 10 } }));
  assert.equal(agyOk.parsed, true);
  assert.equal(agyOk.ok, true);
  assert.deepEqual(agyOk.structured_output, { ok: true });

  const agyFallback = parseAgentOutput({ command: 'agy' }, `warning line\n${JSON.stringify({ status: 'SUCCESS', response: '{"ok":true}' })}`);
  assert.equal(agyFallback.ok, true);
  assert.deepEqual(agyFallback.structured_output, { ok: true });

  const agyErr = parseAgentOutput({ command: 'agy' }, JSON.stringify({ status: 'ERROR', error: 'quota' }));
  assert.equal(agyErr.parsed, true);
  assert.equal(agyErr.ok, false);

  const claudeOk = parseAgentOutput({ command: 'claude' }, JSON.stringify({ subtype: 'success', is_error: false, total_cost_usd: 1.5, structured_output: { ok: true } }));
  assert.equal(claudeOk.ok, true);
  assert.equal(claudeOk.cost, 1.5);
});

test('loadPlan enforces root, reading_order and batch-order invariants', () => {
  const writePlan = (yaml) => {
    const file = join(mkdtempSync(join(tmpdir(), 'plan-')), 'plan.yaml');
    writeFileSync(file, yaml);
    return file;
  };
  assert.ok(loadPlan(writePlan('reading_order: [index, a]\narticles:\n  - { key: index, parent: null, batch: 1, title: Home, brief: b }\n  - { key: a, parent: index, batch: 1, title: A, brief: b }\n')));
  assert.throws(() => loadPlan(writePlan('reading_order: [a, b]\narticles:\n  - { key: a, parent: null, batch: 1, title: A, brief: b }\n  - { key: b, parent: null, batch: 1, title: B, brief: b }\n')), /exactly one root/);
  assert.throws(() => loadPlan(writePlan('reading_order: [a]\narticles:\n  - { key: index, parent: null, batch: 1, title: Home, brief: b }\n  - { key: a, parent: index, batch: 1, title: A, brief: b }\n')), /reading_order must list every article/);
  assert.throws(() => loadPlan(writePlan('reading_order: [a, index]\narticles:\n  - { key: index, parent: null, batch: 1, title: Home, brief: b }\n  - { key: a, parent: index, batch: 1, title: A, brief: b }\n')), /start with the root/);
  assert.throws(() => loadPlan(writePlan('reading_order: [index, p, c]\narticles:\n  - { key: index, parent: null, batch: 1, title: Home, brief: b }\n  - { key: p, parent: index, batch: 2, title: P, brief: b }\n  - { key: c, parent: p, batch: 1, title: C, brief: b }\n')), /comes before its parent/);
});
