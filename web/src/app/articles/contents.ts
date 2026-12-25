import { marked, type Token, type Tokens } from 'marked';
import type { Heading, Section } from './blocks/registry';

function plain(tokens: Token[]): string {
  return tokens.map(token => 'tokens' in token && token.tokens ? plain(token.tokens) :
    'text' in token ? String(token.text) : token.raw).join('');
}

export function headings(markdown: string): Heading[] {
  return marked.lexer(markdown)
    .filter((token): token is Tokens.Heading => token.type === 'heading')
    .map(token => {
      if (token.depth !== 2 && token.depth !== 3) throw new Error('Use H2 and H3 article headings');
      return { level: token.depth, title: plain(token.tokens) };
    });
}

export function outline() {
  const used = new Set(['panel', 'articles', 'reading', 'panel-title', 'mark']);
  const tree: (Section & { children: Section[] })[] = [];
  function allocate(heading: Heading): Section {
    const base = heading.title.normalize('NFC').toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
    let id = base;
    for (let suffix = 2; used.has(id); suffix++) id = base + '-' + suffix;
    used.add(id);
    const section = { ...heading, id };
    if (heading.level === 2) tree.push({ ...section, children: [] });
    else {
      const parent = tree.at(-1);
      if (!parent) throw new Error('Missing parent heading');
      parent.children.push(section);
    }
    return section;
  }
  return { tree, allocate };
}
