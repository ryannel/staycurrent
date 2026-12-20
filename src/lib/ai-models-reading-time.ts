// Reading times for the AI models landing page. Each article is rendered at build
// time and measured with the same rule as the line under its own title
// (src/lib/reading-time.ts), so the landing page can't disagree with the article.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import ArticleBody from '../components/editorial/ArticleBody.astro';
import { readingMinutes } from './reading-time';
import type { AiModelsEntry } from './ai-models';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export async function aiModelsReadingMinutes(
  entries: AiModelsEntry[],
  components: Record<string, any>,
  hrefFor: (key: string) => string,
): Promise<Record<string, number>> {
  const container = await AstroContainer.create();
  const minutes: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.key === 'index') continue;
    const body = await container.renderToString(components[entry.key], { props: { entry, entries, hrefFor } });
    const article = await container.renderToString(ArticleBody, { slots: { default: body } });
    // The article element on the page also holds the eyebrow, the title and the
    // words of the line under it, so count those too.
    // Keep whitespace between the elements, or neighbouring words count as one.
    minutes[entry.key] = readingMinutes(`<article>\n<p>AI models</p>\n<h1>${escape(entry.title)}</h1>\n<p>${entry.type} AI-generated</p>\n${article}\n</article>`);
  }
  return minutes;
}
