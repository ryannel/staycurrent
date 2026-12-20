import { articleTypes, type ArticleType } from './article-types';

// Published articles are built at /learn/ai-models/. Every article, including
// drafts, is also built on the review route when AI_MODELS_DRAFT_PREVIEW=1, so a
// batch can be read in place before the owner authorises its publication.
export const aiModelsHome = '/learn/ai-models/';
export const aiModelsReviewHome = '/review/ai-models/';

// The collection's parts, in reading order, from the plan
// (docs/coverage/ai-models-2026-12-12.yaml), with the line the landing page shows
// for each. Each article names its part in its own .meta.json file, so adding an
// article never means editing a shared list.
export const aiModelsParts = [
  { key: 'how-models-work', title: 'How models work', summary: 'What a model is, how training sets its weights, and the two ways models generate, steered by what they’re conditioned on.' },
  { key: 'language-models', title: 'How language models work', summary: 'What happens inside a language model between your text and its reply, and why it fails the way it does.' },
  { key: 'working-with-models', title: 'Working with models', summary: 'When to hand a task to a model and how much checking the result needs, starting with how to judge a model by its outputs.' },
  { key: 'reading-and-running', title: 'Reading and running models', summary: 'What a model’s description tells you, for language, image and video models, and what the model needs to run.' },
  { key: 'images-and-adapting', title: 'Images and adapting models', summary: 'How an image pipeline turns a prompt into a picture and how each control acts on it, then whether to change what a model sees or change its weights.' },
  { key: '3d-video-audio', title: '3D, video and audio', summary: 'How models produce 3D objects, video and sound, and what to ask about licences, provenance and consent.' },
  { key: 'building', title: 'Building with models', summary: 'What a feature built on a model is made of, and how to keep it reliable, fast, affordable and secure.' },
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
