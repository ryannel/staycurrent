// Runs a commission: starts the jobs the machine says are needed, applies each
// result through the machine, saves after every change, and stops when nothing
// more can move without the owner. Executors are injected so tests can fake them.
import { advance, applyResult, applyEffect, neededJobs } from './machine.mjs';
import { ordered } from './commission.mjs';

export function readyJobs(state, plan, config) {
  const jobs = [];
  for (const e of ordered(state, plan)) {
    for (const job of neededJobs(e, config)) jobs.push({ key: e.key, job, stage: e.stage, round: e.round, phase: e.phase });
  }
  return jobs;
}

export function advanceAll(state, now) {
  let changed = [];
  for (let moved = true; moved;) {
    moved = false;
    for (const [k, e] of Object.entries(state.entities)) {
      const next = advance(e, state, now);
      if (next.stage !== e.stage) { state.entities[k] = next; changed.push(`${k} → ${next.stage}`); moved = true; }
    }
  }
  return changed;
}

export async function runCommission({ state, plan, config, execute, save, log = () => {}, now = () => new Date().toISOString(), once = false }) {
  const running = new Map();
  let stopReason = null;
  const overBudget = () => config.budgetUsd != null && state.cost >= config.budgetUsd;

  for (;;) {
    const moved = advanceAll(state, now());
    if (moved.length) await save(state, moved.join('; '));

    if (!stopReason && overBudget()) {
      stopReason = `budget of $${config.budgetUsd} reached ($${state.cost.toFixed(2)} spent)`;
      log(`Stopping new work: ${stopReason}`);
    }
    if (!stopReason) {
      for (const j of readyJobs(state, plan, config)) {
        const id = `${j.key}|${j.job}`;
        if (running.has(id) || running.size >= config.maxAgents) continue;
        log(`start ${j.key} ${j.job} (round ${j.round})`);
        running.set(id, execute(j, state).then(
          (outcome) => ({ id, j, outcome }),
          (err) => ({ id, j, outcome: { ok: false, error: err?.stack ?? String(err) } }),
        ));
      }
    }
    if (!running.size) break;

    const { id, j, outcome } = await Promise.race(running.values());
    running.delete(id);
    state.cost += outcome.cost ?? 0;
    const e = state.entities[j.key];
    if (!e || e.stage !== j.stage || e.round !== j.round || e.stageJobs[j.job]) {
      log(`ignore stale result ${id}`);
      await save(state, `stale result for ${id} ignored`);
      continue;
    }
    const { entity, effects } = applyResult(e, j.job, outcome, config, now());
    state.entities[j.key] = entity;
    for (const fx of effects) {
      if (state.entities[fx.key]) state.entities[fx.key] = applyEffect(state.entities[fx.key], fx, now());
    }
    const summary = outcome.ok ? `${j.key} ${j.job}: ${entity.stage}` : `${j.key} ${j.job} failed${entity.stage === 'escalated' ? ', escalated' : ''}`;
    log(summary);
    await save(state, summary, { key: j.key, job: j.job, round: j.round, phase: j.phase, outcome });
    if (once && !running.size) break;
  }
  state.stopped = { at: now(), reason: stopReason ?? 'nothing more can move without the owner' };
  await save(state, `run stopped: ${state.stopped.reason}`);
  return state;
}
