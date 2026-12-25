import { approved, type BlockName } from './blocks/registry';
import { imageSource } from '../content/content-policy';

export type Reference =
  | { type: 'markdown'; location: string }
  | { type: 'component'; location: BlockName };

export interface Article {
  id: string;
  slug: string;
  title: string;
  description: string;
  keywords: readonly string[];
  category: string;
  contentType: Reference['type'] | 'hybrid';
  content: readonly Reference[];
  angularVersion?: string;
  image?: { src: string; alt: string };
}

export function markdownPath(location: string): string {
  if (!/^(?:[\w-]+\/)*[\w-]+\.md$/.test(location)) throw new Error('Invalid article path');
  return '/articles/' + location;
}

export function validate(entries: readonly Article[]) {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  for (const article of entries) {
    const { id, slug, title, description, category, keywords, image, content, contentType } = article;
    if (ids.has(id) || slugs.has(slug)) throw new Error('Duplicate article ID or slug');
    ids.add(id);
    slugs.add(slug);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !keywords.length ||
        ![id, slug, title, description, category, ...keywords, article.angularVersion ?? 'any'].every(s => s.trim())) {
      throw new Error('Invalid article metadata');
    }
    if (image && (!image.alt.trim() || !imageSource(image.src, {kind:'editorial', images:[image.src]}))) {
      throw new Error('Invalid image');
    }
    const kinds = new Set(content.map(item => item.type));
    if (!content.length || (kinds.size > 1 ? 'hybrid' : content[0]!.type) !== contentType) {
      throw new Error('Invalid article content type');
    }
    for (const item of content) {
      if (item.type === 'markdown') markdownPath(item.location);
      else if (item.type !== 'component' || !approved(item.location)) throw new Error('Unknown block');
    }
  }
  return entries;
}

export function search(entries: readonly Article[], query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return entries.filter(entry => {
    const fields = [entry.title, entry.category, entry.description, ...entry.keywords].join(' ').toLowerCase();
    return terms.every(term => fields.includes(term));
  });
}
