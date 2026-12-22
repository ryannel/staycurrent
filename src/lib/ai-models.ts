import { articleTypes, type ArticleType } from './article-types';

// Published articles are built at /learn/ai-models/. Every article, including
// drafts, is also built on the review route when AI_MODELS_DRAFT_PREVIEW=1, so a
// batch can be read in place before the owner authorises its publication.
export const aiModelsHome = '/learn/ai-models/';
export const aiModelsReviewHome = '/review/ai-models/';

// The collection's parts, in reading order, from the plan
// (docs/coverage/ai-models-2026-12-20.yaml), with the line the landing page shows
// for each. Each article names its part in its own .meta.json file, so adding an
// article never means editing a shared list.
export const aiModelsParts = [
  { key: 'how-models-work', title: 'Foundations', summary: 'How prompts turn into outputs, how weights and layers learn, how embeddings encode meaning, and how sampling and conditioning steer generation.' },
  { key: 'language-models', title: 'Language models', summary: 'Tokens, attention and transformers, context windows, turning base models into assistants, reasoning compute, failure modes and multimodal inputs.' },
  { key: 'working-with-models', title: 'Working with and evaluating models', summary: 'Durable principles for working with models day to day, building trustworthy evaluations, and how coding agents loop with tools.' },
  { key: 'reading-and-running', title: 'Architectures and running models', summary: 'Memory bandwidth and hardware budgets, dense versus mixture-of-experts architectures, quantisation, and model files and licences.' },
  { key: 'images-and-adapting', title: 'Images and adapting models', summary: 'Image generation, editing, structural control, LoRAs, fine-tuning language models, and probing or steering internal activations.' },
  { key: '3d-video-audio', title: '3D, video and audio', summary: 'Representing and generating 3D shapes and materials, video and audio models, and provenance, watermarking and responsible use.' },
  { key: 'building', title: 'Building with models', summary: 'Retrieval, reliable agent workflows, latency and cost budgets, on-device models, production monitoring, security, and a field overview.' },
] as const;
export type AiModelsPart = (typeof aiModelsParts)[number]['key'];

export interface AiModelsMetadata {
  title: string;
  description: string;
  parent: string | null;
  part: AiModelsPart;
  order: number;
  type: ArticleType;
  status: 'draft' | 'reviewed' | 'published';
}

export interface AiModelsEntry extends AiModelsMetadata {
  key: string;
  href: string;
}

export function aiModelsFileKey(path: string): string {
  return path.split('/').at(-1)!.replace(/(?:\.meta\.json|\.astro)$/, '');
}

export function aiModelsHref(key: string, home: string = aiModelsHome): string {
  return key === 'index' ? home : `${home}${key}/`;
}

// Only completed file pairs (an .astro article and its .meta.json) become
// reading destinations, so the collection lists an article once it is merged.
export function aiModelsEntries(keys: string[], metadata: Record<string, unknown>, home: string = aiModelsHome): AiModelsEntry[] {
  const parts = aiModelsParts.map(part => part.key as string);
  return keys.filter(key => metadata[key]).map(key => {
    const meta = metadata[key] as AiModelsMetadata;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)
      || typeof meta.title !== 'string' || !meta.title.trim()
      || typeof meta.description !== 'string' || !meta.description.trim()
      || !(meta.parent === null || typeof meta.parent === 'string')
      || !parts.includes(meta.part)
      || !Number.isFinite(meta.order)
      || !articleTypes.includes(meta.type)
      || !['draft', 'reviewed', 'published'].includes(meta.status)) {
      throw new Error(`Invalid AI models article metadata: ${key}`);
    }
    return { ...meta, key, href: aiModelsHref(key, home) };
  }).sort((a, b) => (a.key === 'index' ? -1 : b.key === 'index' ? 1 : a.order - b.order || a.key.localeCompare(b.key)));
}

export function aiModelsNeighbours(entry: AiModelsEntry, entries: AiModelsEntry[]) {
  const parent = entries.find(item => item.key === entry.parent);
  const children = entries.filter(item => item.parent === entry.key);
  // The landing page is the collection's home, reached by the parent link, so
  // the reading path runs through the articles only.
  const path = entries.filter(item => item.key !== 'index');
  const index = path.findIndex(item => item.key === entry.key);
  return {
    parent,
    children,
    previous: index > 0 ? path[index - 1] : undefined,
    next: index >= 0 ? path[index + 1] : undefined,
  };
}
