// STATUS.md: where every piece of the commission stands. The script rewrites it after
// every change; nobody edits it by hand.
import { ordered } from './commission.mjs';

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ');

export function renderStatus(state, plan, config) {
  const ents = ordered(state, plan);
  const title = (e) => (e.key === '@plan' ? 'Plan review' : e.kind === 'batch' ? `Batch ${e.batch}: collection read` : plan.byKey[e.key]?.title ?? e.key);
  const lines = [
    `# ${config.collection}: authoring status`,
    '',
    `Written by \`scripts/authoring/run.mjs\` after every change; don't edit it by hand.`,
    `Updated ${state.updated ?? state.created}. Spent so far: $${state.cost.toFixed(2)}${config.budgetUsd != null ? ` of $${config.budgetUsd}` : ''}.`,
    ...(state.stopped ? [`Last run stopped ${state.stopped.at}: ${state.stopped.reason}.`] : []),
    '',
  ];

  const escalated = ents.filter((e) => e.stage === 'escalated');
  lines.push('## Waiting on the owner', '');
  if (!escalated.length) lines.push('Nothing.', '');
  for (const e of escalated) {
    lines.push(`- **${title(e)}** (\`${e.key}\`), from ${e.escalation.from} in round ${e.escalation.round}: ${e.escalation.reason}.`);
    if (e.escalation.detail) lines.push(`  ${esc(e.escalation.detail).slice(0, 600)}`);
    lines.push(`  Decide with \`node scripts/authoring/run.mjs decide <commission> ${e.key} retry|another-round|accept --note "…"\`.`);
  }
  if (escalated.length) lines.push('');

  lines.push('## Where each piece stands', '', '| Work | Stage | Round | Open findings | Cost |', '| --- | --- | --- | --- | --- |');
  for (const e of ents) {
    const round = e.kind === 'batch' ? '' : `${e.phase === 'collection' ? 'collection ' : ''}${e.round || ''}`;
    lines.push(`| ${esc(title(e))} | ${e.stage} | ${round} | ${e.open.length || ''} | $${e.cost.toFixed(2)} |`);
  }
  lines.push('');

  const rejected = ents.flatMap((e) => e.rejected.map((r) => ({ e, r })));
  lines.push('## Findings not acted on', '');
  if (!rejected.length) lines.push('None.', '');
  for (const { e, r } of rejected) {
    const f = e.findings[r.id] ?? {};
    lines.push(`- **${r.id}** (${f.grade}, ${f.perspective}): ${esc(f.problem)}`, `  Rejected by the ${r.by} in round ${r.round}: ${esc(r.reason)}`);
  }
  return lines.join('\n') + '\n';
}
