import { articleTypes, type ArticleType } from './article-types';

// Published articles are built at /learn/ai-models/. Every article, including
// drafts, is also built on the review route when AI_MODELS_DRAFT_PREVIEW=1, so a
// batch can be read in place before the owner authorises its publication.
export const aiModelsHome = '/learn/ai-models/';
export const aiModelsReviewHome = '/review/ai-models/';

// The collection's parts, in reading order, from the plan
// (docs/coverage/ai-models-2026-12-12.yaml). Each article names its part in its
// own .meta.json file, so adding an article never means editing a shared list.
export const aiModelsParts = [
  { key: 'how-models-work', title: 'How models work' },
  { key: 'language-models', title: 'How language models work' },
  { key: 'working-with-models', title: 'Working with models' },
  { key: 'reading-and-running', title: 'Reading and running models' },
  { key: 'images-and-adapting', title: 'Images and adapting models' },
  { key: '3d-video-audio', title: '3D, video and audio' },
  { key: 'building', title: 'Building with models' },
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
  const index = entries.findIndex(item => item.key === entry.key);
  return {
    parent,
    children,
    previous: index > 0 ? entries[index - 1] : undefined,
    next: entries[index + 1],
  };
}
