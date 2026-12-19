import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newEntity, advance, applyResult, applyEffect, neededJobs, decide } from '../lib/machine.mjs';

const config = { perspectives: ['reader', 'scope'], maxRounds: 3, maxCheckAttempts: 3, maxJobAttempts: 2 };
const T = '2026-12-12T00:00:00Z';
const ok = (data) => ({ ok: true, data, cost: 0.5 });
const f = (grade, problem = 'p') => ({ grade, location: 'l', problem, evidence: 'e' });
const article = (fields = {}) => newEntity({ key: 'a', kind: 'article', batch: 1, parent: null, ...fields });
const step = (e, job, outcome) => applyResult(e, job, outcome, config, T).entity;

function reviewed(e, findings = {}) {
  for (const job of neededJobs(e, config)) e = step(e, job, ok({ findings: findings[job] ?? [], strengths: [] }));
  return e;
}

test('a queued article waits for the plan and its parent', () => {
  const ctx = { entities: { '@plan': newEntity({ key: '@plan', kind: 'plan', stage: 'reviewing' }), p: article({ key: 'p' }) } };
  const child = article({ key: 'c', parent: 'p' });
  assert.equal(advance(child, ctx, T).stage, 'queued');
  ctx.entities['@plan'].stage = 'done';
  assert.equal(advance(child, ctx, T).stage, 'queued');
  ctx.entities.p.stage = 'done';
  assert.equal(advance(child, ctx, T).stage, 'writing');
});

test('a clean article goes from writing through checks and reviews to merging and done', () => {
  let e = advance(article(), { entities: {} }, T);
  e = step(e, 'write', ok({ status: 'complete', summary: 's', preview_path: '/review/x/a/' }));
  assert.equal(e.stage, 'checking');
  e = step(e, 'checks', ok({ passed: true }));
  assert.equal(e.stage, 'reviewing');
  assert.deepEqual(neededJobs(e, config), ['review:reader', 'review:scope']);
  e = reviewed(e, { 'review:reader': [f('Low')] });
  assert.equal(e.stage, 'merging');
  assert.equal(e.lows.length, 1);
  e = step(e, 'merge', ok({ merged: true }));
  assert.equal(e.stage, 'done');
  assert.equal(e.cost, 2.5);
});

test('reviews wait for every perspective before moving on', () => {
  let e = article({ stage: 'reviewing', round: 1 });
  e = step(e, 'review:reader', ok({ findings: [f('Medium')], strengths: [] }));
  assert.equal(e.stage, 'reviewing');
  assert.deepEqual(neededJobs(e, config), ['review:scope']);
});

test('failing checks go to a fix and back, and escalate after the limit', () => {
  let e = article({ stage: 'checking', round: 1, afterChecks: 'reviewing' });
  for (let i = 1; i < config.maxCheckAttempts; i++) {
    e = step(e, 'checks', ok({ passed: false, output: 'build failed' }));
    assert.equal(e.stage, 'fixing');
    e = step(e, 'fix-checks', ok({ status: 'fixed', summary: 's' }));
    assert.equal(e.stage, 'checking');
  }
  e = step(e, 'checks', ok({ passed: false, output: 'still failing' }));
  assert.equal(e.stage, 'escalated');
  assert.match(e.escalation.reason, /checks still failing/);
});

test('accepted findings are repaired, checked and confirmed before merging', () => {
  let e = reviewed(article({ stage: 'reviewing', round: 1 }), { 'review:scope': [f('Critical'), f('Medium'), f('Low')] });
  assert.equal(e.stage, 'repairing');
  assert.equal(e.open.length, 2);
  e = step(e, 'repair', ok({ results: e.open.map((id) => ({ id, outcome: 'fixed' })), summary: 's' }));
  assert.equal(e.stage, 'checking');
  assert.equal(e.afterChecks, 'confirming');
  e = step(e, 'checks', ok({ passed: true }));
  assert.equal(e.stage, 'confirming');
  e = step(e, 'confirm', ok({ statuses: e.open.map((id) => ({ id, status: 'resolved', evidence: 'x' })), new_findings: [] }));
  assert.equal(e.stage, 'merging');
  assert.equal(e.open.length, 0);
});

test('a finding that remains starts another round, and the round limit escalates', () => {
  let e = reviewed(article({ stage: 'reviewing', round: 1 }), { 'review:reader': [f('Medium')] });
  for (let round = 1; round <= config.maxRounds; round++) {
    assert.equal(e.round, round);
    e = step(e, 'repair', ok({ results: [{ id: e.open[0], outcome: 'fixed' }], summary: 's' }));
    e = step(e, 'checks', ok({ passed: true }));
    e = step(e, 'confirm', ok({ statuses: [{ id: e.open[0], status: 'remains', evidence: 'x' }], new_findings: [] }));
  }
  assert.equal(e.stage, 'escalated');
  assert.match(e.escalation.reason, /still open after 3 rounds/);
});

test('a new problem found by the confirmation is tracked as an open finding', () => {
  let e = reviewed(article({ stage: 'reviewing', round: 1 }), { 'review:reader': [f('Medium')] });
  e = step(e, 'repair', ok({ results: [{ id: e.open[0], outcome: 'fixed' }], summary: 's' }));
  e = step(e, 'checks', ok({ passed: true }));
  e = step(e, 'confirm', ok({ statuses: [{ id: e.open[0], status: 'resolved', evidence: 'x' }], new_findings: [f('Critical', 'new')] }));
  assert.equal(e.stage, 'repairing');
  assert.equal(e.round, 2);
  assert.equal(e.findings[e.open[0]].problem, 'new');
});

test('disputes go to the adjudicator; an overturned finding is recorded as rejected', () => {
  let e = reviewed(article({ stage: 'reviewing', round: 1 }), { 'review:reader': [f('Medium', 'wrong'), f('Medium', 'right')] });
  const [wrong, right] = e.open;
  e = step(e, 'repair', ok({ results: [{ id: wrong, outcome: 'disputed', evidence: 'the source says otherwise' }, { id: right, outcome: 'fixed' }], summary: 's' }));
  e = step(e, 'checks', ok({ passed: true }));
  assert.equal(e.stage, 'adjudicating');
  e = step(e, 'adjudicate', ok({ rulings: [{ id: wrong, ruling: 'overturned', reason: 'source checked' }] }));
  assert.equal(e.stage, 'confirming');
  assert.deepEqual(e.open, [right]);
  assert.equal(e.rejected[0].by, 'adjudicator');
});

test('an upheld dispute stays open for the next round', () => {
  let e = reviewed(article({ stage: 'reviewing', round: 1 }), { 'review:reader': [f('Medium')] });
  const id = e.open[0];
  e = step(e, 'repair', ok({ results: [{ id, outcome: 'disputed', evidence: 'x' }], summary: 's' }));
  e = step(e, 'checks', ok({ passed: true }));
  e = step(e, 'adjudicate', ok({ rulings: [{ id, ruling: 'upheld', reason: 'still misleading' }] }));
  e = step(e, 'confirm', ok({ statuses: [{ id, status: 'remains', evidence: 'x' }], new_findings: [] }));
  assert.equal(e.stage, 'repairing');
  assert.equal(e.findings[id].upheld, 'still misleading');
});

test('an agent that fails twice escalates rather than being accepted', () => {
  let e = article({ stage: 'writing', round: 1 });
  e = step(e, 'write', { ok: false, error: 'report does not match its schema' });
  assert.equal(e.stage, 'writing');
  e = step(e, 'write', { ok: false, error: 'timed out' });
  assert.equal(e.stage, 'escalated');
});

test('a blocked writer escalates with its questions', () => {
  const e = step(article({ stage: 'writing', round: 1 }), 'write', ok({ status: 'blocked', summary: 's', questions: ['Which model?'] }));
  assert.equal(e.stage, 'escalated');
  assert.equal(e.escalation.detail, 'Which model?');
});

test('the plan review needs no checks or merge', () => {
  let e = newEntity({ key: '@plan', kind: 'plan', phase: 'plan', stage: 'reviewing', round: 1 });
  assert.deepEqual(neededJobs(e, config), ['review:plan']);
  e = step(e, 'review:plan', ok({ findings: [f('Medium')], strengths: [] }));
  e = step(e, 'repair', ok({ results: [{ id: e.open[0], outcome: 'fixed' }], summary: 's' }));
  assert.equal(e.stage, 'confirming');
  e = step(e, 'confirm', ok({ statuses: [{ id: e.open[0], status: 'resolved', evidence: 'x' }], new_findings: [] }));
  assert.equal(e.stage, 'done');
});

test('a collection read reopens the articles it finds problems in', () => {
  const ctx = { entities: { a: article({ stage: 'done' }), b: article({ key: 'b', stage: 'done' }) } };
  let batch = advance(newEntity({ key: '@batch-1', kind: 'batch', batch: 1, stage: 'waiting', phase: 'batch' }), ctx, T);
  assert.equal(batch.stage, 'checking');
  batch = step(batch, 'batch-checks', ok({ passed: true }));
  const { entity, effects } = applyResult(batch, 'collection-read', ok({ findings: [{ ...f('Medium'), article: 'a' }, { ...f('Low'), article: 'b' }] }), config, T);
  assert.equal(entity.stage, 'repairs');
  const a = applyEffect(ctx.entities.a, effects.find((x) => x.key === 'a'), T);
  const b = applyEffect(ctx.entities.b, effects.find((x) => x.key === 'b'), T);
  assert.equal(a.stage, 'repairing');
  assert.equal(a.phase, 'collection');
  assert.equal(a.needsSync, true);
  assert.equal(b.stage, 'done');
  ctx.entities.a = { ...a, stage: 'done' };
  assert.equal(advance(entity, ctx, T).stage, 'done');
});

test('only the owner clears an escalation, and the decision is recorded', () => {
  let e = article({ stage: 'writing', round: 1 });
  e = step(step(e, 'write', { ok: false, error: 'x' }), 'write', { ok: false, error: 'x' });
  assert.throws(() => decide(article(), 'retry', 'n', T));
  const retried = decide(e, 'retry', 'try again with more time', T);
  assert.equal(retried.stage, 'writing');
  assert.equal(retried.history.at(-2).decidedBy, 'owner');
  let open = reviewed(article({ stage: 'reviewing', round: 1 }), { 'review:reader': [f('Medium')] });
  const accepted = decide(open, 'accept', 'good enough as it stands', T);
  assert.equal(accepted.stage, 'merging');
  assert.equal(accepted.rejected[0].by, 'owner');
});

test('finding ids are matched with or without the entity prefix', () => {
  let e = reviewed(article({ stage: 'reviewing', round: 1 }), { 'review:reader': [f('Medium', 'a'), f('Medium', 'b')] });
  const [a, b] = e.open;
  const short = (id) => id.split('#')[1];
  e = step(e, 'repair', ok({ results: [{ id: short(a), outcome: 'disputed', evidence: 'source' }, { id: b, outcome: 'fixed' }, { id: 'nonsense', outcome: 'fixed' }], summary: 's' }));
  assert.equal(e.repairNotes[a].outcome, 'disputed');
  assert.deepEqual(e.disputes.map((d) => d.id), [a]);
  assert.equal(e.history.find((h) => h.unmatchedId)?.unmatchedId, 'nonsense');
  e = step(e, 'checks', ok({ passed: true }));
  e = step(e, 'adjudicate', ok({ rulings: [{ id: short(a), ruling: 'overturned', reason: 'r' }] }));
  assert.deepEqual(e.open, [b]);
  e = step(e, 'confirm', ok({ statuses: [{ id: short(b), status: 'resolved', evidence: 'x' }], new_findings: [] }));
  assert.equal(e.stage, 'merging');
});
