// The authoring state machine. Pure functions: they take an entity (the plan, an
// article or a batch) and return a new one. Only these functions move an entity
// between stages, and only `done` here means done. Agents report; they never decide.
//
// Article:  queued → writing → checking ⇄ fixing → reviewing → [repairing → checking →
//           (adjudicating) → confirming]* → merging → done
// Plan:     reviewing → [repairing → (adjudicating) → confirming]* → done
// Batch:    waiting → checking → reading → repairs → done
// Any entity can end in `escalated`, which only the owner clears (see decide()).

export const ACCEPTED = new Set(['Critical', 'Medium']);

export function newEntity(fields) {
  return {
    round: 0, phase: 'article', stage: 'queued', stageJobs: {}, attempts: {},
    findings: {}, open: [], lows: [], rejected: [], disputes: [], repairNotes: {},
    checkFailure: null, checkAttempts: 0, afterChecks: null, needsSync: false,
    history: [], escalation: null, cost: 0, report: null, ...fields,
  };
}

const clone = (o) => structuredClone(o);

function enter(e, stage, now, note) {
  e.stage = stage;
  e.stageJobs = {};
  e.history.push({ at: now, stage, ...(note ? { note } : {}) });
}

function escalate(e, reason, now, detail) {
  e.escalation = { reason, at: now, from: e.stage, round: e.round, ...(detail ? { detail } : {}) };
  enter(e, 'escalated', now, reason);
}

function articlesOf(ctx, batch) {
  return Object.values(ctx.entities).filter((x) => x.kind === 'article' && x.batch === batch);
}

// Moves entities whose dependencies are met. Called before every scheduling pass.
export function advance(entity, ctx, now) {
  const e = clone(entity);
  if (e.kind === 'article' && e.stage === 'queued') {
    const plan = ctx.entities['@plan'];
    const parent = e.parent && ctx.entities[e.parent];
    if ((!plan || plan.stage === 'done') && (!parent || parent.stage === 'done')) {
      e.round = 1;
      enter(e, 'writing', now, 'dependencies done');
    }
  }
  if (e.kind === 'batch' && e.stage === 'waiting') {
    const arts = articlesOf(ctx, e.batch);
    if (arts.length && arts.every((a) => a.stage === 'done')) enter(e, 'checking', now, 'every article done');
  }
  if (e.kind === 'batch' && e.stage === 'repairs') {
    if (articlesOf(ctx, e.batch).every((a) => a.stage === 'done')) enter(e, 'done', now, 'collection repairs confirmed');
  }
  return e;
}

export function perspectivesFor(e, config) {
  return e.kind === 'plan' ? ['plan'] : config.perspectives;
}

// The jobs the entity's current stage still needs.
export function neededJobs(e, config) {
  const byStage = {
    writing: ['write'],
    checking: [e.kind === 'batch' ? 'batch-checks' : 'checks'],
    fixing: ['fix-checks'],
    reviewing: perspectivesFor(e, config).map((p) => `review:${p}`),
    repairing: ['repair'],
    adjudicating: ['adjudicate'],
    confirming: ['confirm'],
    merging: ['merge'],
    reading: ['collection-read'],
  };
  return (byStage[e.stage] ?? []).filter((job) => !e.stageJobs[job]);
}

function addFinding(e, id, f, extra) {
  e.findings[id] = { id, ...f, round: e.round, phase: e.phase, ...extra };
  const list = ACCEPTED.has(f.grade) ? e.open : e.lows;
  if (!list.includes(id)) list.push(id); // a retried review rewrites its own findings
}

// Agents sometimes report a finding's id without the entity prefix ("p1-plan-1" for
// "@plan#p1-plan-1"). Match either form; an id that matches nothing is recorded, not dropped.
export function resolveId(e, id) {
  if (e.findings[id]) return id;
  const full = `${e.key}#${id}`;
  if (e.findings[full]) return full;
  const tail = Object.keys(e.findings).filter((k) => k.endsWith(`#${id}`) || k.endsWith(id));
  return tail.length === 1 ? tail[0] : null;
}

function byFinding(e, list, now, job) {
  const map = new Map();
  for (const item of list ?? []) {
    const id = resolveId(e, item.id);
    if (id) map.set(id, { ...item, id });
    else e.history.push({ at: now, job, unmatchedId: item.id });
  }
  return map;
}

function afterClean(e, now) {
  if (e.kind === 'plan') enter(e, 'done', now, 'no open findings');
  else enter(e, 'merging', now, 'no open findings');
}

function toChecking(e, now, after) {
  if (e.kind === 'plan') return enter(e, after, now);
  e.afterChecks = after;
  e.checkAttempts = 0;
  enter(e, 'checking', now);
}

// Applies one job's outcome. Returns the new entity and any effects on other entities.
// outcome: { ok: true, data, cost } or { ok: false, error, cost }
export function applyResult(entity, job, outcome, config, now) {
  const e = clone(entity);
  const effects = [];
  e.cost += outcome.cost ?? 0;
  if (!outcome.ok) {
    e.attempts[job] = (e.attempts[job] ?? 0) + 1;
    e.history.push({ at: now, job, failed: String(outcome.error).slice(0, 2000) });
    if (e.attempts[job] >= config.maxJobAttempts) escalate(e, `${job} failed ${e.attempts[job]} times`, now, String(outcome.error).slice(0, 2000));
    return { entity: e, effects };
  }
  e.attempts[job] = 0;
  e.stageJobs[job] = 'done';
  const d = outcome.data ?? {};
  const kind = job.split(':')[0];

  switch (kind) {
    case 'write':
      e.report = d;
      if (d.status === 'blocked') escalate(e, 'the writer is blocked', now, (d.questions ?? []).join('\n'));
      else toChecking(e, now, 'reviewing');
      break;

    case 'checks':
      if (d.passed) {
        e.checkFailure = null;
        enter(e, e.afterChecks ?? 'reviewing', now, 'checks passed');
      } else {
        e.checkAttempts += 1;
        e.checkFailure = d.output;
        if (e.checkAttempts >= config.maxCheckAttempts) escalate(e, `checks still failing after ${e.checkAttempts} attempts`, now, d.output);
        else enter(e, 'fixing', now, 'checks failed');
      }
      break;

    case 'fix-checks':
      if (d.status === 'blocked') escalate(e, 'the writer cannot make the checks pass', now, (d.questions ?? []).join('\n'));
      else enter(e, 'checking', now, 'check fix submitted');
      break;

    case 'review': {
      const p = job.slice('review:'.length);
      (d.findings ?? []).forEach((f, i) => addFinding(e, `${e.key}#${e.phase[0]}${e.round}-${p}-${i + 1}`, f, { perspective: p }));
      e.history.push({ at: now, job, findings: (d.findings ?? []).length });
      if (neededJobs(e, config).length) break;
      if (e.open.length) enter(e, 'repairing', now, `${e.open.length} accepted findings`);
      else afterClean(e, now);
      break;
    }

    case 'repair': {
      const results = byFinding(e, d.results, now, job);
      e.disputes = [];
      for (const id of e.open) {
        const r = results.get(id);
        e.repairNotes[id] = r ? { outcome: r.outcome, note: r.note ?? '', round: e.round } : { outcome: 'not reported', round: e.round };
        if (r?.outcome === 'disputed') e.disputes.push({ id, evidence: r.evidence ?? r.note ?? '' });
      }
      e.lows = [];
      e.needsSync = false;
      toChecking(e, now, e.disputes.length ? 'adjudicating' : 'confirming');
      break;
    }

    case 'adjudicate': {
      for (const r of byFinding(e, d.rulings, now, job).values()) {
        if (!e.disputes.some((x) => x.id === r.id)) continue;
        if (r.ruling === 'overturned') {
          e.open = e.open.filter((id) => id !== r.id);
          e.rejected.push({ id: r.id, by: 'adjudicator', reason: r.reason, round: e.round });
        } else {
          e.findings[r.id].upheld = r.reason;
        }
      }
      e.disputes = [];
      enter(e, 'confirming', now);
      break;
    }

    case 'confirm': {
      const resolved = new Set([...byFinding(e, d.statuses, now, job).values()].filter((s) => s.status === 'resolved').map((s) => s.id));
      for (const id of e.open) if (resolved.has(id)) e.findings[id].resolvedRound = e.round;
      e.open = e.open.filter((id) => !resolved.has(id));
      (d.new_findings ?? []).forEach((f, i) => addFinding(e, `${e.key}#${e.phase[0]}${e.round}-confirm-${i + 1}`, f, { perspective: 'confirm' }));
      if (!e.open.length) afterClean(e, now);
      else if (e.round >= config.maxRounds) escalate(e, `${e.open.length} findings still open after ${e.round} rounds`, now, e.open.join(', '));
      else {
        e.round += 1;
        enter(e, 'repairing', now, `${e.open.length} findings still open`);
      }
      break;
    }

    case 'merge':
      if (d.merged) enter(e, 'done', now, 'merged');
      else escalate(e, 'merge failed', now, d.output);
      break;

    case 'batch-checks':
      if (d.passed) enter(e, 'reading', now, 'batch builds');
      else escalate(e, 'the merged batch fails its checks', now, d.output);
      break;

    case 'collection-read': {
      const byArticle = Map.groupBy(d.findings ?? [], (f) => f.article);
      for (const [key, findings] of byArticle) effects.push({ type: 'collection-findings', key, findings });
      e.history.push({ at: now, job, findings: (d.findings ?? []).length });
      const reopened = effects.filter((x) => x.findings.some((f) => ACCEPTED.has(f.grade)));
      if (reopened.length) enter(e, 'repairs', now, `${reopened.length} articles to repair`);
      else enter(e, 'done', now, 'no accepted collection findings');
      e.lowFindings = (d.findings ?? []).filter((f) => !ACCEPTED.has(f.grade));
      break;
    }

    default:
      throw new Error(`Unknown job ${job}`);
  }
  return { entity: e, effects };
}

// Applies an effect produced by another entity's result.
export function applyEffect(entity, effect, now) {
  const e = clone(entity);
  if (effect.type !== 'collection-findings') throw new Error(`Unknown effect ${effect.type}`);
  const accepted = effect.findings.filter((f) => ACCEPTED.has(f.grade));
  if (!accepted.length) return e;
  e.phase = 'collection';
  e.round = 1;
  effect.findings.forEach((f, i) => {
    const { article: _a, ...finding } = f;
    addFinding(e, `${e.key}#c1-collection-${i + 1}`, finding, { perspective: 'collection' });
  });
  e.needsSync = true;
  enter(e, 'repairing', now, `${accepted.length} collection findings`);
  return e;
}

// The owner's decisions on an escalated (or any) entity. Recorded with the owner's note.
export function decide(entity, action, note, now) {
  const e = clone(entity);
  const record = { at: now, decidedBy: 'owner', action, note };
  if (action === 'retry') {
    if (e.stage !== 'escalated') throw new Error(`${e.key} is not escalated`);
    const from = e.escalation.from;
    e.attempts = {};
    e.checkAttempts = 0;
    e.history.push(record);
    enter(e, from === 'escalated' ? 'queued' : from, now, 'owner: retry');
  } else if (action === 'another-round') {
    e.round += 1;
    e.history.push(record);
    enter(e, 'repairing', now, 'owner: another round');
  } else if (action === 'accept') {
    for (const id of e.open) e.rejected.push({ id, by: 'owner', reason: note, round: e.round });
    e.open = [];
    e.history.push(record);
    if (e.kind === 'batch') enter(e, 'done', now, 'owner: accepted');
    else afterClean(e, now);
  } else {
    throw new Error(`Unknown decision ${action}: use retry, another-round or accept`);
  }
  e.escalation = null;
  return e;
}
