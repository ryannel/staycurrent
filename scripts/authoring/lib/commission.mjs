// A commission's settings, plan and saved state.
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { parse } from 'yaml';
import { newEntity } from './machine.mjs';

export const DEFAULTS = {
  perspectives: ['reader', 'practitioner', 'animations', 'scope'],
  scope: { planReview: true, batches: [] },
  maxRounds: 3,
  maxCheckAttempts: 3,
  maxJobAttempts: 2,
  maxAgents: 4,
  maxBuilds: 2,
  budgetUsd: null,
  gateRules: [],
  previewPortBase: 4600,
  worktreeRoot: '../staycurrent-worktrees',
  commit: true,
  commitEveryMinutes: 0,
  push: false,
  commitTrailer: '',
  agent: {
    command: 'agy',
    model: 'gemini-4-neon-high',
    effort: null,
    timeoutMinutes: 90,
    permissionMode: 'accept-edits',
    dangerouslySkipPermissions: false,
    allowedTools: ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'WebFetch', 'WebSearch', 'Skill', 'Agent', 'TodoWrite'],
    reviewerDisallowedTools: ['Edit', 'Write', 'NotebookEdit'],
    maxBudgetUsdPerJob: null,
  },
  agents: {
    review: { model: 'gemini-4-carbon-high' },
    confirm: { model: 'gemini-4-carbon-high' },
    adjudicate: { model: 'gemini-4-carbon-high' },
    'collection-read': { model: 'gemini-4-carbon-high' },
  },
};

// Resolves the agent settings for a job ("write", "review:reader", …), layering any
// stage-level and exact-job overrides from config.agents onto config.agent.
export function agentFor(config, job) {
  const kind = job.split(':')[0];
  return { ...config.agent, ...config.agents?.[kind], ...config.agents?.[job] };
}

export function loadCommission(dir, root = process.cwd()) {
  const commissionDir = resolve(root, dir);
  const file = join(commissionDir, 'authoring.json');
  if (!existsSync(file)) throw new Error(`No authoring.json in ${dir}`);
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const sameHost = !raw.agent?.command || raw.agent.command === DEFAULTS.agent.command;
  const baseAgents = sameHost ? DEFAULTS.agents : {};
  const config = {
    ...DEFAULTS,
    ...raw,
    agent: { ...DEFAULTS.agent, ...raw.agent },
    agents: { ...baseAgents, ...raw.agents },
    scope: { ...DEFAULTS.scope, ...raw.scope },
  };
  for (const k of ['collection', 'plan', 'readme', 'reference', 'sources', 'collectionSlug', 'previewFlag']) {
    if (!config[k]) throw new Error(`authoring.json needs "${k}"`);
  }
  const plan = loadPlan(resolve(root, config.plan));
  const paths = {
    root,
    commissionDir,
    rel: dir.replace(/\/$/, ''),
    // The live state is written after every change outside git (in .authoring-runs), and
    // copied into the commission folder's authoring/ when the script commits.
    committedDir: join(commissionDir, 'authoring'),
    liveDir: resolve(root, '.authoring-runs', commissionDir.split('/').pop(), 'live'),
    logsDir: resolve(root, '.authoring-runs', commissionDir.split('/').pop()),
    worktreeRoot: resolve(root, config.worktreeRoot),
  };
  paths.stateFile = join(paths.liveDir, 'state.json');
  paths.statusFile = join(paths.liveDir, 'STATUS.md');
  paths.recordsDir = join(paths.liveDir, 'records');
  return { config, plan, paths };
}

export function loadPlan(file) {
  const plan = parse(readFileSync(file, 'utf8'));
  const keys = plan.articles.map((a) => a.key);
  if (new Set(keys).size !== keys.length) throw new Error('Duplicate article keys in the plan');
  for (const a of plan.articles) {
    if (a.parent && !keys.includes(a.parent)) throw new Error(`${a.key}: unknown parent ${a.parent}`);
    if (typeof a.batch !== 'number') throw new Error(`${a.key}: no batch`);
  }
  plan.byKey = Object.fromEntries(plan.articles.map((a) => [a.key, a]));
  const roots = plan.articles.filter((a) => !a.parent);
  if (roots.length !== 1) throw new Error(`Plan needs exactly one root (parent: null), found ${roots.length}`);
  if (roots[0].batch !== 1) throw new Error(`Root article ${roots[0].key} must be in batch 1`);
  for (const a of plan.articles) {
    if (a.parent && plan.byKey[a.parent].batch > a.batch) {
      throw new Error(`${a.key} (batch ${a.batch}) comes before its parent ${a.parent} (batch ${plan.byKey[a.parent].batch})`);
    }
  }
  plan.order = plan.reading_order ?? keys;
  if (new Set(plan.order).size !== plan.order.length || plan.order.length !== keys.length || plan.order.some((k) => !plan.byKey[k])) {
    throw new Error('reading_order must list every article key exactly once');
  }
  if (plan.order[0] !== roots[0].key) {
    throw new Error(`reading_order must start with the root article ${roots[0].key}`);
  }
  return plan;
}

// The entities a commission's scope covers.
export function initialEntities(plan, config) {
  const entities = {};
  if (config.scope.planReview) entities['@plan'] = newEntity({ key: '@plan', kind: 'plan', phase: 'plan', stage: 'reviewing', round: 1 });
  for (const n of config.scope.batches) {
    const arts = plan.articles.filter((a) => a.batch === n);
    if (!arts.length) throw new Error(`Batch ${n} has no articles`);
    for (const a of arts) entities[a.key] = newEntity({ key: a.key, kind: 'article', batch: n, parent: a.parent ?? null });
    entities[`@batch-${n}`] = newEntity({ key: `@batch-${n}`, kind: 'batch', batch: n, stage: 'waiting', phase: 'batch' });
  }
  return entities;
}

// The live state if there is one, otherwise the last committed state.
export function loadState({ paths }) {
  for (const file of [paths.stateFile, join(paths.committedDir, 'state.json')]) {
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  }
  return null;
}

export function saveJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
  renameSync(tmp, file);
}

// Adds entities for batches or a plan review newly put in scope, keeping existing ones.
export function extendScope(state, plan, config) {
  const added = [];
  for (const [k, v] of Object.entries(initialEntities(plan, config))) {
    if (!state.entities[k]) { state.entities[k] = v; added.push(k); }
  }
  return added;
}

// Reading order: plan first, then articles in the plan's order, then batches.
export function ordered(state, plan) {
  const rank = (k) => (k === '@plan' ? -1 : k.startsWith('@batch-') ? 1e6 + Number(k.slice(7)) : plan.order.indexOf(k));
  return Object.values(state.entities).sort((a, b) => rank(a.key) - rank(b.key));
}
