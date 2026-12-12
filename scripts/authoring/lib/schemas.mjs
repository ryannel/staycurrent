// JSON schemas for each agent's structured report. The CLI validates the agent's
// final output against these (--json-schema); validate() checks again here, so a
// malformed report is retried rather than read generously.

const str = { type: 'string' };
const strings = { type: 'array', items: str };

export const finding = {
  type: 'object',
  additionalProperties: false,
  required: ['grade', 'location', 'problem', 'evidence'],
  properties: {
    grade: { enum: ['Critical', 'Medium', 'Low'] },
    location: { ...str, description: 'Where in the work: section heading, paragraph or figure, and the page path' },
    problem: { ...str, description: 'The problem it causes the reader' },
    evidence: { ...str, description: 'Quotation, source or observation that shows the problem' },
    suggestion: { ...str, description: 'Optional fix, kept separate from the problem' },
  },
};

const object = (required, properties) => ({ type: 'object', additionalProperties: false, required, properties });

export const schemas = {
  write: object(['status', 'summary'], {
    status: { enum: ['complete', 'blocked'] },
    summary: str,
    preview_path: { ...str, description: 'The draft page path, such as /review/ai-models/tokens/' },
    files: strings,
    questions: { ...strings, description: 'Only when blocked: questions only the owner can answer' },
  }),
  'fix-checks': object(['status', 'summary'], {
    status: { enum: ['fixed', 'blocked'] },
    summary: str,
    questions: strings,
  }),
  review: object(['findings', 'strengths'], {
    findings: { type: 'array', items: finding },
    strengths: { ...strings, description: 'Passages that work well, so a repair keeps them' },
    summary: str,
  }),
  repair: object(['results', 'summary'], {
    results: {
      type: 'array',
      items: object(['id', 'outcome'], {
        id: str,
        outcome: { enum: ['fixed', 'disputed'] },
        note: str,
        evidence: { ...str, description: 'Required for a dispute: the source, brief or measurement that shows the finding is wrong' },
      }),
    },
    summary: str,
  }),
  adjudicate: object(['rulings'], {
    rulings: {
      type: 'array',
      items: object(['id', 'ruling', 'reason'], { id: str, ruling: { enum: ['upheld', 'overturned'] }, reason: str }),
    },
  }),
  confirm: object(['statuses', 'new_findings'], {
    statuses: {
      type: 'array',
      items: object(['id', 'status', 'evidence'], { id: str, status: { enum: ['resolved', 'remains'] }, evidence: str }),
    },
    new_findings: { type: 'array', items: finding },
    heavier: { ...str, description: 'Whether the repair made the work heavier to read, and where' },
  }),
  'collection-read': (articleKeys) => object(['findings'], {
    findings: {
      type: 'array',
      items: { ...finding, required: [...finding.required, 'article'], properties: { ...finding.properties, article: { enum: articleKeys } } },
    },
    summary: str,
  }),
};

export function schemaFor(job, ctx = {}) {
  const kind = job.split(':')[0];
  const s = schemas[kind];
  if (!s) throw new Error(`No schema for ${job}`);
  return typeof s === 'function' ? s(ctx.articleKeys ?? []) : s;
}

// A small validator for the subset of JSON Schema used above.
export function validate(schema, value, path = '$') {
  const errors = [];
  if (schema.enum) {
    if (!schema.enum.includes(value)) errors.push(`${path}: expected one of ${schema.enum.join(', ')}`);
    return errors;
  }
  if (schema.type === 'string') {
    if (typeof value !== 'string') errors.push(`${path}: expected a string`);
  } else if (schema.type === 'array') {
    if (!Array.isArray(value)) return [`${path}: expected an array`];
    value.forEach((v, i) => errors.push(...validate(schema.items, v, `${path}[${i}]`)));
  } else if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [`${path}: expected an object`];
    for (const k of schema.required ?? []) if (!(k in value)) errors.push(`${path}.${k}: missing`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) errors.push(...validate(schema.properties[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) errors.push(`${path}.${k}: not allowed`);
    }
  }
  return errors;
}
