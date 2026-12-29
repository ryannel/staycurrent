// Builds each job's prompt from the templates in ../prompts. A prompt gives the work and
// its inputs by path; it never carries another reviewer's view or a verdict on the work.
import { readFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const promptsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'prompts');
const template = (name) => readFileSync(join(promptsDir, `${name}.md`), 'utf8');

export function render(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in vars)) throw new Error(`Prompt variable {{${k}}} has no value`);
    return vars[k];
  });
}

export function perspective(name, vars) {
  const [first, ...rest] = template(`perspectives/${name}`).split('\n');
  return { name: first.replace(/^#\s*/, ''), text: render(rest.join('\n').trim(), vars) };
}

export function worktreeFor(key, { config, paths }) {
  const name = `${paths.commissionDir.split('/').pop()}-${key}`;
  return { path: join(paths.worktreeRoot, name), branch: `authoring/${paths.commissionDir.split('/').pop()}/${key}` };
}

export function portFor(key, slot, { plan, config }) {
  const i = key.startsWith('@') ? plan.order.length + Number(key.replace(/\D/g, '') || 0) : plan.order.indexOf(key);
  return config.previewPortBase + i * 10 + slot;
}

const formatFinding = (f) => [
  `- **${f.id}** (${f.grade}${f.upheld ? ', upheld by the adjudicator' : ''}) at ${f.location}`,
  `  Problem: ${f.problem}`,
  `  Evidence: ${f.evidence}`,
  ...(f.suggestion ? [`  Suggestion: ${f.suggestion}`] : []),
  ...(f.upheld ? [`  Adjudicator: ${f.upheld}`] : []),
].join('\n');

function articleVars(key, { plan }) {
  const a = plan.byKey[key];
  const parent = a.parent && plan.byKey[a.parent];
  // Its children, and its siblings in the same batch: the articles most likely to overlap.
  const others = plan.articles.filter((x) => x.key !== key && (x.parent === key || (a.parent && x.parent === a.parent && x.batch === a.batch)));
  return {
    key, title: a.title, batch: String(a.batch), brief: a.brief.trim(),
    parentBlock: parent ? `Parent article: **${parent.title}** (\`${parent.key}\`). Its brief: ${parent.brief.trim()}\n\n` : 'This is the collection\'s opening article.\n\n',
    neighboursBlock: others.length
      ? `Neighbouring articles, and what each owns (the plan has the rest):\n\n${others.map((x) => `- **${x.title}** (\`${x.key}\`): ${x.brief.trim()}`).join('\n')}\n`
      : '',
  };
}

// The prompt and options for one job of one entity.
export function buildJob(j, state, commission) {
  const { config, plan, paths } = commission;
  const e = state.entities[j.key];
  const kind = j.job.split(':')[0];
  const rel = (p) => relative(paths.root, p) || '.';
  const base = {
    collection: config.collection, readme: config.readme, plan: config.plan,
    reference: config.reference, sources: config.sources,
    collectionSlug: config.collectionSlug, previewFlag: config.previewFlag,
  };
  base.environment = config.environmentNote ? `\n${config.environmentNote.trim()}\n` : '';
  base.context = render(template('_context'), base);

  if (kind === 'collection-read') {
    const keys = plan.order.filter((k) => state.entities[k]?.batch === e.batch);
    const list = keys.map((k) => `- \`${k}\`: ${plan.byKey[k].title}, at ${state.entities[k].report?.preview_path ?? `/review/${config.collectionSlug}/${k}/`}`).join('\n');
    return {
      prompt: render(template('collection-read'), { ...base, batch: String(e.batch), worktree: paths.root, port: String(portFor(e.key, 0, commission)), articleList: list }),
      cwd: paths.root, reviewer: true, port: portFor(e.key, 0, commission), schemaContext: { articleKeys: keys },
    };
  }

  const isPlan = e.kind === 'plan';
  const perspectiveName = kind === 'review' ? j.job.slice(7) : '';
  const coldReader = !isPlan && kind === 'review' && perspectiveName === 'reader';
  const coldContext = [
    `## The commission`,
    '',
    `You are one agent in a Stay Current commission for the collection "${config.collection}". Your structured report is the only thing the script reads. Don't push, don't switch branches, and keep any scratch files outside the repository.`,
    base.environment.trim(),
  ].filter(Boolean).join('\n');
  const vars = isPlan
    ? { ...base, article: '## The work\n\nThe plan itself, with its reference sheet and sources.\n' }
    : coldReader
      ? { ...base, context: coldContext, article: `## The article\n\n**${plan.byKey[j.key].title}** (key \`${j.key}\`)\n` }
      : { ...base, article: render(template('_article'), articleVars(j.key, commission)) };
  const wt = isPlan ? { path: paths.root, branch: '(the commission branch)' } : worktreeFor(j.key, commission);
  const preview = e.report?.preview_path ?? `/review/${config.collectionSlug}/${j.key}/`;
  const slot = kind === 'review' ? config.perspectives.indexOf(j.job.slice(7)) + 1 : 0;
  const port = portFor(j.key, Math.max(slot, 0), commission);
  const whereToRead = isPlan
    ? `The plan is \`${config.plan}\`; its reference sheet and sources are listed above.`
    : `The draft is in the git worktree at \`${wt.path}\`, already built with \`${config.previewFlag}=1\` into \`dist/\`. Serve it with \`pnpm preview --port ${port}\` from that folder and read it at http://localhost:${port}${preview}. Don't rebuild, and stop the server you started before you finish. The article's source files are in the same worktree.`;
  const whereToWork = isPlan
    ? `Use the staycurrent-plan skill. Edit the plan files (\`${config.plan}\` and its reference sheet) in \`${rel(paths.root)}\`, and commit your changes there.`
    : `Use the staycurrent-write skill. Work only in the git worktree at \`${wt.path}\` (branch \`${wt.branch}\`). Run \`${config.previewFlag}=1 pnpm build\` there and fix what it reports for your pages, then commit in the worktree.`;
  const open = e.open.map((id) => e.findings[id]);

  switch (kind) {
    case 'write': {
      const first = !e.parent && plan.order[0] === j.key;
      const draftStatus = ' Give the article\'s metadata the status `draft`: only the owner\'s authorisation publishes it.';
      const infrastructure = first
        ? 'This is the collection\'s first page, so also set up the collection\'s draft route. Make articles discoverable from their own files (for example with `import.meta.glob`), so that no later article has to edit a shared list, and so that a page listing the collection builds without broken links now and shows each article once it is merged.'
        : 'The collection\'s draft route already exists. Add only your article\'s own files; if you must change a shared file, say why in your report.' + draftStatus;
      return { prompt: render(template('write'), { ...vars, worktree: wt.path, branch: wt.branch, infrastructure }), cwd: wt.path, worktree: wt };
    }
    case 'fix-checks':
      return { prompt: render(template('fix-checks'), { ...vars, worktree: wt.path, branch: wt.branch, checkFailure: e.checkFailure ?? '' }), cwd: wt.path, worktree: wt };
    case 'review': {
      const p = perspective(j.job.slice(7), base);
      return { prompt: render(template('review'), { ...vars, workName: isPlan ? 'plan' : 'draft', perspectiveName: p.name, perspective: p.text, whereToRead }), cwd: wt.path, reviewer: true, port: isPlan ? null : port };
    }
    case 'repair': {
      const lows = e.lows.map((id) => e.findings[id]);
      return {
        prompt: render(template('repair'), {
          ...vars, workName: isPlan ? 'plan' : 'article', whereToWork,
          openFindings: open.map(formatFinding).join('\n\n'),
          lowsBlock: lows.length ? `Optional polish (Low), which you may take or leave:\n\n${lows.map(formatFinding).join('\n\n')}\n\n` : '',
          upheldBlock: open.some((f) => f.upheld) ? 'Findings marked upheld were disputed and upheld by the adjudicator: fix them.\n\n' : '',
        }),
        cwd: wt.path, worktree: isPlan ? null : wt,
      };
    }
    case 'adjudicate': {
      const disputes = e.disputes.map((d) => `${formatFinding(e.findings[d.id])}\n  Writer's evidence: ${d.evidence}`).join('\n\n');
      return { prompt: render(template('adjudicate'), { ...vars, whereToRead, disputes }), cwd: wt.path, reviewer: true, port: isPlan ? null : port };
    }
    case 'confirm':
      return { prompt: render(template('confirm'), { ...vars, whereToRead, openFindings: open.map(formatFinding).join('\n\n') }), cwd: wt.path, reviewer: true, port: isPlan ? null : port };
    default:
      throw new Error(`${j.job} is not an agent job`);
  }
}

export const AGENT_JOBS = new Set(['write', 'fix-checks', 'review', 'repair', 'adjudicate', 'confirm', 'collection-read']);
