import { describe, expect, test, vi } from 'vitest';
import { marked, type Tokens } from 'marked';
import { MarkdownBuffer, fence } from '../src/app/content/markdown';
import { highlight } from '../src/app/content/highlight';
import { imageSource, linkTarget, type Policy } from '../src/app/content/content-policy';

const assistant: Policy = {kind:'assistant'};
const editorial: Policy = {kind:'editorial',images:['/articles/one.png','/articles/../two.png']};

describe('content policies', () => {
  test.each(['javascript:alert(1)','jAvA&#x73;cript:x','%6Aavascript%3Ax','data:text/html,test',
    '//tracker.test','http://example.test','https://user@host.test','https:\\evil.test','file:///c'])(
    'rejects %s', url => expect(linkTarget(url, assistant)).toBeUndefined());
  test('limits images and local fragments to approved editorial inputs', () => {
    expect(linkTarget('#intro',editorial)).toBe('#intro');
    expect(linkTarget('#intro',assistant)).toBeUndefined();
    expect(imageSource('/articles/one.png',editorial)).toBe('/articles/one.png');
    expect(imageSource('/articles/../two.png',editorial)).toBeUndefined();
    expect(imageSource('/articles/one.png',assistant)).toBeUndefined();
    expect(imageSource('/articles/two.png',editorial)).toBeUndefined();
  });
});

test('preserves CRLF, indentation and tabs on copy', () => {
  const block = new MarkdownBuffer().render('## Title\r\n\r\n~~~js\r\n  a\r\n\tb\r\n~~~', true)[1]!;
  expect(fence(block.token as Tokens.Code)).toEqual({closed:true,source:'  a\r\n\tb'});
});

test('retains the stable prefix and reconciles final tokens', () => {
  const buffer = new MarkdownBuffer();
  const lexer = vi.spyOn(marked,'lexer');
  const first = buffer.render('## Topic\n\nOne',false,['topic']);
  const next = buffer.render('## Topic\n\nOne two',false,['topic']);
  expect(next[0]).toBe(first[0]);
  expect(lexer).toHaveBeenLastCalledWith('One two');
  expect(next).toEqual(buffer.render('## Topic\n\nOne two',true,['topic']));
  lexer.mockRestore();
});

test('oversized tails stay literal until finalization', () => {
  const source = '**' + 'ب'.repeat(5000) + '**';
  const buffer = new MarkdownBuffer();
  expect(buffer.render(source,false)[0]?.token.type).toBe('text');
  expect(buffer.render(source,true)[0]?.token.type).toBe('paragraph');
});

test('unknown or oversized snippets are never highlighted', async () => {
  expect(await highlight('constructor','let x')).toBeUndefined();
  expect(await highlight('ts','x'.repeat(8193))).toBeUndefined();
});

test('split delimiters, links, lists and fences reconcile to one-shot output', () => {
  const buffer = new MarkdownBuffer();
  let source = '';
  for (const piece of ['#', '# Title\n\n1. a\n   - b', '\n\n[doc](htt', 'ps://angular.dev)',
    '\n\n| a | b |\n|--', '-|---|\n| 1', ' | 2 |\n\n~~', '~ts\nconst x = 1;', '\n~~', '~']) {
    source += piece;
    const blocks = buffer.render(source, false);
    if (source.includes('const')) {
      expect(blocks.at(-1)!.token.type).toBe('code');
      expect(fence(blocks.at(-1)!.token as Tokens.Code).closed).toBe(source.endsWith('\n~~~'));
    }
  }
  const result = buffer.render(source, true);
  expect(result).toEqual(new MarkdownBuffer().render(source, true));
  expect(result.map(b => b.token.type)).toEqual(['heading','list','paragraph','table','code']);
});
