import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, openSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { sh, agentProcess, clearAgentFiles } from '../lib/executors.mjs';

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
