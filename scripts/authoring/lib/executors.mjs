// The real executors: agents run as fresh `agy -p` or `claude -p` sessions; checks,
// merges and worktrees run locally. Each returns an outcome for the machine.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, readlinkSync, openSync, closeSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { agentFor } from './commission.mjs';
import { schemaFor, validate } from './schemas.mjs';
import { buildJob, worktreeFor, AGENT_JOBS } from './jobs.mjs';

export const isAgy = (command = '') => /(^|\/)agy$/.test(command);

// Strip API-key variables so `agy` uses the signed-in plan and never bills an API account.
const AGY_STRIP_ENV = new Set(['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'AGY_ADC_AUTH', 'GOOGLE_GEMINI_BASE_URL', 'GOOGLE_APPLICATION_CREDENTIALS']);

export function agyEnv(base = process.env) {
  const env = Object.fromEntries(Object.entries(base).filter(([k]) => !AGY_STRIP_ENV.has(k)));
  env.AGY_CLI_DISABLE_AUTO_UPDATE = 'true';
  return env;
}

// Turns an agent config and job inputs into the CLI arguments, stdin and environment.
export function agentInvocation(a, { prompt, schema, reviewer = false }) {
  if (isAgy(a.command)) {
    const args = ['-p', prompt, '--output-format', 'json', '--json-schema', JSON.stringify(schema)];
    if (a.model) args.push('--model', a.model);
    if (a.effort) args.push('--effort', a.effort);
    const mode = String(a.permissionMode ?? '').toLowerCase();
    if (a.dangerouslySkipPermissions || mode === 'skip-permissions') args.push('--dangerously-skip-permissions');
    // agy refuses `--mode auto` before sign-in finishes (#1787); `--settings` is honoured in print mode.
    else if (mode && mode !== 'turbo') args.push('--settings', JSON.stringify({ agentMode: mode }));
    return { cmd: a.command, args, input: '', env: agyEnv() };
  }
  const args = ['-p', '--output-format', 'json', '--model', a.model, '--json-schema', JSON.stringify(schema), '--permission-mode', a.permissionMode];
  if (a.effort) args.push('--effort', a.effort);
  if (a.maxBudgetUsdPerJob) args.push('--max-budget-usd', String(a.maxBudgetUsdPerJob));
  if (reviewer && a.reviewerDisallowedTools?.length) args.push('--disallowedTools', ...a.reviewerDisallowedTools);
  if (a.allowedTools?.length) args.push('--allowedTools', ...a.allowedTools);
  return { cmd: a.command, args, input: prompt, env: process.env };
}

function parseJsonEnvelope(stdout) {
  const trimmed = String(stdout ?? '').trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch { /* fall through to last JSON line */ }
  const lines = trimmed.split('\n').reverse();
  for (const line of lines) {
    const s = line.trim();
    if (!s.startsWith('{')) continue;
    try { return JSON.parse(s); } catch { /* keep looking */ }
  }
  return null;
}

export function parseAgentOutput(a, stdout) {
  const out = parseJsonEnvelope(stdout);
  if (!out || typeof out !== 'object') return { parsed: false, cost: 0 };
  if (isAgy(a.command)) {
    const status = String(out.status ?? '').toUpperCase();
    let structured = out.structured_output;
    if (structured == null && typeof out.response === 'string') {
      try { structured = JSON.parse(out.response); } catch { /* schema validation will catch */ }
    }
    const ok = status === 'SUCCESS' && !out.error;
    const error = ok ? null : `agent ended with ${status || 'error'}: ${String(out.error ?? out.response ?? '').slice(0, 500)}`;
    return { parsed: true, ok, error, cost: 0, structured_output: structured, result: out.response ?? out.error, usage: out.usage };
  }
  const cost = out.total_cost_usd ?? 0;
  const ok = !out.is_error && out.subtype === 'success';
  const error = ok ? null : `agent ended with ${out.subtype}: ${String(out.result ?? '').slice(0, 500)}`;
  return { parsed: true, ok, error, cost, structured_output: out.structured_output, result: out.result, usage: out.usage };
}

export function sh(cmd, args, { cwd, env, input, timeoutMs } = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false;
    const timer = timeoutMs ? setTimeout(() => { timedOut = true; child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 10000); }, timeoutMs) : null;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (err) => { stderr += String(err); });
    child.on('close', (code) => { if (timer) clearTimeout(timer); resolve({ code: timedOut ? 'timeout' : code, stdout, stderr }); });
    // A command that exits without reading its input must not take the driver down with it.
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const readIf = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');

// Runs an agent with its output in files, so that its result outlives the driver. If an
// agent started by an earlier driver is still running, waits for it and takes its result.
export async function agentProcess(base, cmd, args, { cwd, input, timeoutMs, env, beforeSpawn } = {}) {
  const files = { out: `${base}.out`, err: `${base}.err`, pid: `${base}.pid` };
  if (existsSync(files.pid)) {
    const pid = Number(readFileSync(files.pid, 'utf8'));
    const deadline = statSync(files.pid).mtimeMs + timeoutMs;
    let timedOut = false;
    while (alive(pid)) {
      if (Date.now() > deadline) { timedOut = true; try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } }
      await sleep(timedOut ? 10e3 : 30e3);
    }
    return { code: timedOut ? 'timeout' : 'adopted', stdout: readIf(files.out), stderr: readIf(files.err), adopted: true, files };
  }
  if (beforeSpawn) await beforeSpawn();
  const out = openSync(files.out, 'w'), err = openSync(files.err, 'w');
  const r = await new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env: env ?? process.env, stdio: ['pipe', out, err] });
    writeFileSync(files.pid, String(child.pid));
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 10000); }, timeoutMs);
    child.on('error', (e) => writeFileSync(files.err, String(e), { flag: 'a' }));
    child.on('close', (code) => { clearTimeout(timer); resolve(timedOut ? 'timeout' : code); });
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
  });
  closeSync(out); closeSync(err);
  return { code: r, stdout: readIf(files.out), stderr: readIf(files.err), files };
}

export const clearAgentFiles = (files) => { for (const f of Object.values(files)) rmSync(f, { force: true }); };

// Processes still tied to a worktree (by working folder or command line) once its only
// agent has finished: preview servers and helpers the agent left running.
export function leftoverProcesses(dir, procRoot = '/proc') {
  const found = [];
  for (const name of readdirSync(procRoot)) {
    const pid = Number(name);
    if (!Number.isInteger(pid) || pid === process.pid) continue;
    let cwd = '', cmd = '';
    try { cwd = readlinkSync(join(procRoot, name, 'cwd')); } catch { /* gone or not ours */ }
    try { cmd = readFileSync(join(procRoot, name, 'cmdline'), 'utf8').replaceAll('\0', ' '); } catch { /* gone */ }
    if (cwd === dir || cwd.startsWith(`${dir}/`) || cmd.includes(`${dir}/`)) found.push(pid);
  }
  return found;
}

const tail = (text, lines = 150) => text.split('\n').slice(-lines).join('\n');

function lock() {
  let last = Promise.resolve();
  return (fn) => { const run = last.then(fn, fn); last = run.catch(() => {}); return run; };
}

function semaphore(n) {
  let free = n; const waiting = [];
  return async (fn) => {
    if (free > 0) free -= 1; else await new Promise((r) => waiting.push(r));
    try { return await fn(); } finally { const next = waiting.shift(); if (next) next(); else free += 1; }
  };
}

export function createExecutors(commission) {
  const { config, paths } = commission;
  // The commit trailer can come from the environment, so session details stay out of the repo.
  const trailer = process.env.AUTHORING_COMMIT_TRAILER ?? config.commitTrailer;
  const mainLock = lock();
  const agyStartLock = lock();
  const builds = semaphore(config.maxBuilds);
  let mainBranch = null;
  const branch = async () => (mainBranch ??= (await sh('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: paths.root })).stdout.trim());
  // Logs are numbered on from the last run's, so a restarted driver doesn't reuse a name.
  let runCount = existsSync(paths.logsDir) ? Math.max(0, ...readdirSync(paths.logsDir).map((f) => parseInt(f, 10)).filter(Number.isFinite)) : 0;

  async function ensureWorktree(wt) {
    if (!existsSync(wt.path)) {
      await mainLock(async () => {
        mkdirSync(paths.worktreeRoot, { recursive: true });
        const exists = (await sh('git', ['rev-parse', '--verify', '--quiet', wt.branch], { cwd: paths.root })).code === 0;
        const args = exists ? ['worktree', 'add', wt.path, wt.branch] : ['worktree', 'add', '-b', wt.branch, wt.path, await branch()];
        const r = await sh('git', args, { cwd: paths.root });
        if (r.code !== 0) throw new Error(`git worktree add failed: ${r.stderr}`);
      });
    }
    if (!existsSync(join(wt.path, 'node_modules'))) {
      const r = await sh('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], { cwd: wt.path, timeoutMs: 15 * 60e3 });
      if (r.code !== 0) throw new Error(`pnpm install failed: ${tail(r.stderr || r.stdout, 40)}`);
    }
  }

  // Commits what an agent left uncommitted: everything in its own worktree, or only the
  // named paths in the main checkout.
  async function commitAll(cwd, message, paths = ['-A']) {
    const st = await sh('git', ['status', '--porcelain', ...(paths[0] === '-A' ? [] : ['--', ...paths])], { cwd });
    if (!st.stdout.trim()) return false;
    await sh('git', ['add', ...(paths[0] === '-A' ? ['-A'] : ['--', ...paths])], { cwd });
    const staged = await sh('git', ['diff', '--cached', '--quiet'], { cwd });
    if (staged.code === 0) return false;
    await sh('git', ['commit', '-q', '-m', message + (trailer ? `\n\n${trailer}` : '')], { cwd });
    return true;
  }

  async function build(cwd) {
    return builds(() => sh('pnpm', ['build'], { cwd, env: { [config.previewFlag]: '1' }, timeoutMs: 30 * 60e3 }));
  }

  async function gateIssues(cwd, previewPath) {
    if (!config.gateRules.length) return [];
    const r = await sh('node', ['scripts/check-site/run.mjs', '--json', `--rule=${config.gateRules.join(',')}`], { cwd });
    try {
      // Only this article's page: a collection's opening page is a prefix of every other.
      const page = (w) => w.split(/[\s#?]/)[0].replace(/\/?$/, '/');
      return JSON.parse(r.stdout).issues.filter((i) => page(i.where) === page(previewPath));
    } catch {
      return [{ rule: 'site-check', where: previewPath, message: tail(r.stdout + r.stderr, 20) }];
    }
  }

  // A writer whose earlier session ended without reporting (the driver stopped, or the
  // session timed out) is told what that session left, so it continues the work.
  async function earlierWork(wt) {
    const commits = (await sh('git', ['rev-list', '--count', `${await branch()}..HEAD`], { cwd: wt.path })).stdout.trim();
    const changed = (await sh('git', ['status', '--porcelain'], { cwd: wt.path })).stdout.trim().split('\n').filter(Boolean).length;
    if (!Number(commits) && !changed) return '';
    return `\n\n## Work from an earlier session\n\nAn earlier session on this task ended before it reported. It left ${commits} commit(s) on this branch and ${changed} uncommitted file(s) in the worktree. Read that work first, keep what is sound, finish the task as described above, and report as asked.\n`;
  }

  async function runAgent(j, state) {
    const spec = buildJob(j, state, commission);
    if (spec.worktree) await ensureWorktree(spec.worktree);
    const e = state.entities[j.key];
    if (j.job === 'repair' && e.needsSync && spec.worktree) {
      const r = await sh('git', ['merge', '--no-edit', await branch()], { cwd: spec.worktree.path });
      if (r.code !== 0) {
        await sh('git', ['merge', '--abort'], { cwd: spec.worktree.path });
        return { ok: false, error: `could not bring the worktree up to date with ${await branch()}: ${tail(r.stdout + r.stderr, 30)}` };
      }
    }
    const schema = schemaFor(j.job, spec.schemaContext);
    const a = agentFor(config, j.job);
    const started = Date.now();
    const pendingDir = join(paths.logsDir, 'pending');
    mkdirSync(pendingDir, { recursive: true });
    const base = join(pendingDir, `${j.key.replace('@', '_')}-${j.job.replace(':', '-')}-${j.phase}${j.round}`);
    let prompt = spec.prompt;
    if (j.job === 'write' && spec.worktree && !existsSync(`${base}.pid`)) prompt += await earlierWork(spec.worktree);
    // Two `agy -p` runs starting at the same instant can collide on agy's shared data folder (#1884).
    const beforeSpawn = isAgy(a.command) ? () => agyStartLock(() => sleep(2000)) : null;
    const runOnce = (p) => {
      const inv = agentInvocation(a, { prompt: p, schema, reviewer: !!spec.reviewer });
      return agentProcess(base, inv.cmd, inv.args, { cwd: spec.cwd, input: inv.input, env: inv.env, timeoutMs: a.timeoutMinutes * 60e3, beforeSpawn });
    };
    let r = await runOnce(prompt);
    if (r.adopted && !r.stdout.trim()) {
      // The earlier agent ended with no result to take: start again from the work it left.
      clearAgentFiles(r.files);
      if (j.job === 'write' && spec.worktree) prompt = spec.prompt + await earlierWork(spec.worktree);
      r = await runOnce(prompt);
    }
    // A preview server the agent left running would hold the port for the next job. A
    // worktree's writer or repairer works alone there, so anything still tied to the
    // worktree after it is a leftover.
    if (spec.port) await sh('pkill', ['-f', `preview --port ${spec.port}`]);
    if (spec.worktree && !spec.reviewer) {
      for (const pid of leftoverProcesses(spec.worktree.path)) { try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } }
    }

    const parsed = parseAgentOutput(a, r.stdout);
    const cost = parsed.cost ?? 0;
    const n = String(++runCount).padStart(4, '0');
    mkdirSync(paths.logsDir, { recursive: true });
    writeFileSync(join(paths.logsDir, `${n}-${j.key.replace('@', '_')}-${j.job.replace(':', '-')}.json`), JSON.stringify({
      job: j, command: a.command, model: a.model, cwd: spec.cwd, seconds: Math.round((Date.now() - started) / 1000), exit: r.code, cost, usage: parsed.usage, adopted: !!r.adopted,
      prompt, result: parsed.result, structured_output: parsed.structured_output, stderr: tail(r.stderr, 80),
    }, null, 2));

    clearAgentFiles(r.files);
    if (r.code === 'timeout') return { ok: false, cost, error: `timed out after ${a.timeoutMinutes} minutes` };
    if (!parsed.parsed) return { ok: false, cost, error: `no JSON result (exit ${r.code}): ${tail(r.stderr || r.stdout, 20)}` };
    if (!parsed.ok) return { ok: false, cost, error: parsed.error };
    const errors = validate(schema, parsed.structured_output);
    if (errors.length) return { ok: false, cost, error: `report does not match its schema: ${errors.slice(0, 10).join('; ')}` };
    if (spec.worktree) await commitAll(spec.worktree.path, `authoring: ${j.key} ${j.job} (work the agent left uncommitted)`);
    else if (!spec.reviewer) await mainLock(() => commitAll(paths.root, `authoring: ${j.key} ${j.job}`, [config.plan, config.reference, config.sources].filter(Boolean)));
    return { ok: true, cost, data: parsed.structured_output };
  }

  async function checks(j, state) {
    const e = state.entities[j.key];
    const wt = worktreeFor(j.key, commission);
    await ensureWorktree(wt);
    await commitAll(wt.path, `authoring: ${j.key} uncommitted work before checks`);
    const r = await build(wt.path);
    if (r.code !== 0) return { ok: true, data: { passed: false, output: `pnpm build failed (exit ${r.code}):\n${tail(r.stdout + r.stderr)}` } };
    const preview = e.report?.preview_path ?? `/review/${config.collectionSlug}/${j.key}/`;
    const built = await sh('test', ['-d', join(wt.path, 'dist', preview.replace(/^\//, ''))]);
    if (built.code !== 0) return { ok: true, data: { passed: false, output: `The build has no page at ${preview} with ${config.previewFlag}=1.` } };
    const issues = await gateIssues(wt.path, preview);
    if (issues.length) {
      return { ok: true, data: { passed: false, output: `Gate rules (${config.gateRules.join(', ')}) report ${issues.length} issue(s) on ${preview}:\n${issues.map((i) => `- ${i.rule} ${i.where}: ${i.message}`).join('\n')}` } };
    }
    return { ok: true, data: { passed: true } };
  }

  async function merge(j) {
    const wt = worktreeFor(j.key, commission);
    const into = await branch();
    return mainLock(async () => {
      // A merge an earlier driver left half-done is abandoned and started again.
      for (const cwd of [wt.path, paths.root]) {
        if ((await sh('git', ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], { cwd })).code === 0) await sh('git', ['merge', '--abort'], { cwd });
      }
      const up = await sh('git', ['merge', '--no-edit', into], { cwd: wt.path });
      if (up.code !== 0) {
        await sh('git', ['merge', '--abort'], { cwd: wt.path });
        return { ok: true, data: { merged: false, output: `bringing ${wt.branch} up to date failed:\n${tail(up.stdout + up.stderr, 40)}` } };
      }
      const r = await sh('git', ['merge', '--no-ff', '--no-edit', wt.branch], { cwd: paths.root });
      if (r.code !== 0) {
        await sh('git', ['merge', '--abort'], { cwd: paths.root });
        return { ok: true, data: { merged: false, output: tail(r.stdout + r.stderr, 40) } };
      }
      return { ok: true, data: { merged: true } };
    });
  }

  async function batchChecks() {
    const r = await mainLock(() => build(paths.root));
    return { ok: true, data: r.code === 0 ? { passed: true } : { passed: false, output: tail(r.stdout + r.stderr) } };
  }

  async function execute(j, state) {
    const kind = j.job.split(':')[0];
    if (AGENT_JOBS.has(kind)) return runAgent(j, state);
    if (kind === 'checks') return checks(j, state);
    if (kind === 'merge') return merge(j, state);
    if (kind === 'batch-checks') return batchChecks(j, state);
    throw new Error(`No executor for ${j.job}`);
  }

  return { execute, commitAll, mainLock, branch, trailer };
}
