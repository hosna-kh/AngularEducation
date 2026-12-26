import { readFileSync } from 'node:fs';

const markdown = readFileSync(new URL('./angular-reference.md', import.meta.url), 'utf8');
const normalize = (text: string) => text.normalize('NFKC').toLowerCase()
  .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c]+/g, ' ');

const sections = markdown.trim().split(/^## /m).filter(Boolean).map(section => {
  const [title, keywords, ...body] = section.trim().split(/\r?\n/);
  if (!keywords?.startsWith('Keywords: ')) throw new Error('Invalid local reference section');
  return {
    text: '## ' + title + '\n' + body.join('\n').trim(),
    keywords: keywords.slice(10).split(', ').map(normalize),
  };
});

export function retrieve(question: string) {
  const query = normalize(question);
  return sections.map(section => ({
    text: section.text,
    score: section.keywords.filter(keyword => query.includes(keyword)).length,
  })).filter(hit => hit.score > 0).sort((a,b) => b.score - a.score).slice(0,3).map(hit => hit.text);
}
