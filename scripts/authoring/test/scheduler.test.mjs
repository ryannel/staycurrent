import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCommission } from '../lib/scheduler.mjs';
import { initialEntities } from '../lib/commission.mjs';
import { schemaFor, validate } from '../lib/schemas.mjs';

const plan = {
  order: ['root', 'one', 'two'],
  articles: [
    { key: 'root', parent: null, batch: 1, title: 'Root', brief: 'b' },
    { key: 'one', parent: 'root', batch: 1, title: 'One', brief: 'b' },
    { key: 'two', parent: 'root', batch: 1, title: 'Two', brief: 'b' },
  ],
};
plan.byKey = Object.fromEntries(plan.articles.map((a) => [a.key, a]));
const config = {
  perspectives: ['reader', 'scope'], maxRounds: 3, maxCheckAttempts: 3, maxJobAttempts: 2,
  maxAgents: 3, budgetUsd: null, scope: { planReview: true, batches: [1] },
};

// A fake team: every reviewer finds one Medium problem in round one, repairs fix it.
function fakeExecute(log) {
  return async (j, state) => {
    log.push(`${j.key} ${j.job}`);
    const e = state.entities[j.key];
    const kind = j.job.split(':')[0];
    const data = {
      write: { status: 'complete', summary: 's' },
      checks: { passed: true },
      'batch-checks': { passed: true },
      merge: { merged: true },
      review: { findings: e.round === 1 && e.phase !== 'collection' ? [{ grade: 'Medium', location: 'l', problem: 'p', evidence: 'e' }] : [], strengths: [] },
      repair: { results: e.open.map((id) => ({ id, outcome: 'fixed' })), summary: 's' },
      confirm: { statuses: e.open.map((id) => ({ id, status: 'resolved', evidence: 'x' })), new_findings: [] },
      'collection-read': { findings: [{ grade: 'Medium', location: 'l', problem: 'two repeats one', evidence: 'e', article: 'two' }] },
    }[kind];
    if (!['checks', 'merge', 'batch-checks'].includes(kind)) {
      assert.deepEqual(validate(schemaFor(j.job, { articleKeys: ['root', 'one', 'two'] }), data), [], `${j.job} fake report is valid`);
    }
    return { ok: true, data, cost: 1 };
  };
}

test('a commission runs from plan review through a batch and its collection read', async () => {
  const state = { created: 't', cost: 0, entities: initialEntities(plan, config) };
  const log = [];
  const saves = [];
  await runCommission({ state, plan, config, execute: fakeExecute(log), save: async (_, m) => saves.push(m) });
  for (const k of ['@plan', 'root', 'one', 'two', '@batch-1']) assert.equal(state.entities[k].stage, 'done', k);
  assert.ok(log.indexOf('@plan review:plan') < log.indexOf('root write'), 'plan review comes first');
  assert.ok(log.indexOf('root merge') < log.indexOf('one write'), 'children start after their parent is done');
  assert.equal(state.entities.two.phase, 'collection', 'the collection finding reopened two');
  assert.equal(state.entities.one.phase, 'article');
  assert.equal(state.cost, log.length);
  assert.match(state.stopped.reason, /nothing more can move/);
});

test('the budget stops new work but lets running work finish', async () => {
  const state = { created: 't', cost: 0, entities: initialEntities(plan, config) };
  const log = [];
  await runCommission({ state, plan, config: { ...config, budgetUsd: 3 }, execute: fakeExecute(log), save: async () => {} });
  assert.match(state.stopped.reason, /budget/);
  assert.ok(log.length >= 3 && log.length < 10);
});

test('an escalation stops that piece of work and the run ends for the owner', async () => {
  const state = { created: 't', cost: 0, entities: initialEntities(plan, { ...config, scope: { planReview: false, batches: [1] } }) };
  const execute = async (j) => (j.job === 'write' ? { ok: false, error: 'nope' } : { ok: true, data: {} });
  await runCommission({ state, plan, config, execute, save: async () => {} });
  assert.equal(state.entities.root.stage, 'escalated');
  assert.equal(state.entities.one.stage, 'queued');
});
