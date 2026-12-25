import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { articles } from '../src/app/articles/manifest';
import { markdownPath, search, validate, type Article } from '../src/app/articles/catalog';
import { approved, loadBlock, type BlockName } from '../src/app/articles/blocks/registry';
import { headings, outline } from '../src/app/articles/contents';
import { MarkdownBuffer, fence } from '../src/app/content/markdown';
import { marked, type Tokens } from 'marked';

const first = articles[0]!;
test('all declared article assets exist and Markdown is readable', () => {
  for (const article of articles) {
    if (article.image) expect(readFileSync('public' + article.image.src).length).toBeGreaterThan(0);
    for (const ref of article.content) {
      if (ref.type !== 'markdown') continue;
      const source = readFileSync('public' + markdownPath(ref.location), 'utf8');
      expect(source.trim()).not.toBe('');
      expect(() => headings(source)).not.toThrow();
    }
  }
});
test('all manifest entries pass and a new existing-block entry needs no logic', () => {
  const next = { ...first, id:'extra', slug:'another' };
  expect(validate([...articles, next])).toHaveLength(articles.length + 1);
  expect(() => validate([first,{...next,id:first.id}])).toThrow('Duplicate');
  expect(() => validate([first,{...next,slug:first.slug}])).toThrow('Duplicate');
  expect(() => validate([{ ...first, contentType:'component' }])).toThrow();
  expect(() => validate([{ ...first, content:[] }])).toThrow();
  expect(() => validate([{ ...first, image:{src:'https://invalid.test/a.png',alt:'x'} }])).toThrow();
});

test.each(['../x.md','/x.md','a/../x.md','a%2fb.md','x.md?q','https://invalid.test/x.md',
  'a\\b.md','x.js','%2e%2e/x.md','a//x.md'])('blocks %s',path=>{
  expect(() => markdownPath(path)).toThrow();
});

test('rejects arbitrary and inherited component names', async () => {
  expect(approved('notice')).toBe(true);
  for (const id of ['constructor','__proto__','../notice','Unknown']) {
    expect(approved(id)).toBe(false);
    await expect(loadBlock(id as BlockName)).rejects.toThrow();
    expect(() => validate([{ ...first, contentType:'component', content:[
      {type:'component',location:id}
    ] } as Article])).toThrow();
  }
});

test('matches all terms across normalized metadata', () => {
  expect(search(articles,'  REACTIVITY   Basket   effect ')).toEqual([articles[1]]);
  expect(search(articles,'   ')).toEqual(articles);
  expect(search(articles,'missing')).toEqual([]);
});

test('headings are ordered and unique across blocks including suffix collisions', () => {
  const { tree, allocate } = outline();
  const topics = headings('## **Hello**\n### Hello\n## Hello-2\n## سلام\n## ???');
  expect(topics.map(allocate).map(s => s.id)).toEqual(['hello','hello-2','hello-2-2','سلام','section']);
  expect(allocate({title:'Hello',level:2}).id).toBe('hello-3');
  expect(tree[0]?.children[0]?.id).toBe('hello-2');
  expect(() => headings('# Primary')).toThrow();
});

test('mixed line endings survive a nested blockquote fence', () => {
  const [block] = new MarkdownBuffer().render('> ~~~ts\r\n>   a\r\n>   b\n>   c\r\n> ~~~',true);
  const snippets: string[] = [];
  marked.walkTokens([block!.token],token => {
    if (token.type === 'code') snippets.push(fence(token as Tokens.Code).source);
  });
  expect(snippets).toEqual(['  a\r\n  b\n  c']);
});
