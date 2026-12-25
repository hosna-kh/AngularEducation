import { expect, test } from 'vitest';
import hljs from 'highlight.js/lib/core';
import typescript from 'highlight.js/lib/languages/typescript';
import { marked } from 'marked';

test('Highlight.js TypeScript grammar loads', () => {
  hljs.registerLanguage('typescript', typescript);
  expect(hljs.highlight('const x = 1;', { language: 'typescript' }).value)
    .toContain('hljs-keyword');
});

test('Marked lexer loads', () => {
  expect(marked.lexer('# Compatibility')[0]?.type).toBe('heading');
});
