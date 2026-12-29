import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildJob } from '../lib/jobs.mjs';
import { newEntity } from '../lib/machine.mjs';
import { schemaFor } from '../lib/schemas.mjs';

// Every job's prompt renders from the real templates: a missing variable or a broken
// template fails here, not in the middle of a run.
const plan = {
  order: ['root', 'one'],
  articles: [
    { key: 'root', parent: null, batch: 1, title: 'Root', brief: 'The opening article.' },
    { key: 'one', parent: 'root', batch: 1, title: 'One', brief: 'A child article.' },
  ],
};
plan.byKey = Object.fromEntries(plan.articles.map((a) => [a.key, a]));
const config = {
  collection: 'Test', plan: 'plan.yaml', reference: 'ref.md', sources: 'sources.md', readme: 'README.md',
  collectionSlug: 'test', previewFlag: 'TEST_DRAFT_PREVIEW', perspectives: ['reader', 'practitioner', 'animations', 'scope'],
  previewPortBase: 4600,
};
const paths = { root: '/repo', commissionDir: '/repo/docs/article-work/test', worktreeRoot: '/worktrees' };
const commission = { config, plan, paths };

const finding = (id) => ({ id, grade: 'Medium', location: 'intro', problem: 'p', evidence: 'e', suggestion: 's' });
const article = (key) => newEntity({
  key, kind: 'article', batch: 1, parent: key === 'root' ? null : 'root', round: 1,
  findings: { [`${key}#a1-reader-1`]: finding(`${key}#a1-reader-1`) }, open: [`${key}#a1-reader-1`],
  disputes: [{ id: `${key}#a1-reader-1`, evidence: 'a source' }], checkFailure: 'build failed',
});
const state = {
  entities: {
    '@plan': newEntity({ key: '@plan', kind: 'plan', phase: 'plan', round: 1, findings: { '@plan#p1-plan-1': finding('@plan#p1-plan-1') }, open: ['@plan#p1-plan-1'], disputes: [] }),
    root: article('root'),
    one: article('one'),
    '@batch-1': newEntity({ key: '@batch-1', kind: 'batch', batch: 1, phase: 'batch' }),
  },
};

const jobs = [
  ...['root', 'one'].flatMap((key) => ['write', 'fix-checks', 'repair', 'adjudicate', 'confirm', ...config.perspectives.map((p) => `review:${p}`)].map((job) => ({ key, job }))),
  ...['review:plan', 'repair', 'confirm'].map((job) => ({ key: '@plan', job })),
  { key: '@batch-1', job: 'collection-read' },
];

for (const { key, job } of jobs) {
  test(`prompt renders: ${key} ${job}`, () => {
    const spec = buildJob({ key, job, round: 1 }, state, commission);
    assert.ok(spec.prompt.length > 200);
    assert.doesNotMatch(spec.prompt, /\{\{\w+\}\}/);
    assert.ok(schemaFor(job, spec.schemaContext));
    if (spec.reviewer && key !== '@plan') assert.ok(spec.port, 'a reviewer that serves the draft has a port to clean up');
  });
}

test('only the opening article sets up the collection', () => {
  assert.match(buildJob({ key: 'root', job: 'write' }, state, commission).prompt, /first page/);
  assert.doesNotMatch(buildJob({ key: 'one', job: 'write' }, state, commission).prompt, /first page/);
});

test('reader review stays cold without the brief or reference files', () => {
  const prompt = buildJob({ key: 'one', job: 'review:reader', round: 1 }, state, commission).prompt;
  assert.doesNotMatch(prompt, /Brief:/);
  assert.doesNotMatch(prompt, /sources\.md/);
  assert.doesNotMatch(prompt, /plan\.yaml/);
});
