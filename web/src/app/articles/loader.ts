import { loadBlock } from './blocks/registry';
import { markdownPath, type Article } from './catalog';
import { headings, outline } from './contents';

const cache = new Map<string, string>();

async function markdown(location: string, signal: AbortSignal) {
  const path = markdownPath(location);
  const cached = cache.get(path);
  if (cached !== undefined) return cached;
  const response = await fetch(path, { signal, redirect: 'error' });
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Article asset unavailable');
  }
  const source = await response.text();
  signal.throwIfAborted();
  if (!source.trim()) throw new Error('Empty article');
  cache.set(path, source);
  return source;
}

export async function loadArticle(article: Article, signal: AbortSignal) {
  const pending = new Map<string, Promise<string>>();
  const parts = await Promise.all(article.content.map(async ref => {
    if (ref.type === 'component') return loadBlock(ref.location);
    const request = pending.get(ref.location) ?? markdown(ref.location, signal);
    pending.set(ref.location, request);
    const source = await request;
    return { source, headings: headings(source) };
  }));
  signal.throwIfAborted();
  const { tree, allocate } = outline();
  const blocks = parts.map(part => {
    const sections = part.headings.map(allocate);
    return 'source' in part
      ? { source: part.source, ids: sections.map(section => section.id) }
      : { component: part.component, inputs: { sections } };
  });
  return { blocks, tree, policy: { kind: 'editorial' as const, images: article.image ? [article.image.src] : [] } };
}
