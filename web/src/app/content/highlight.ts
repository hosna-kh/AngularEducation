import hljs from 'highlight.js/lib/core';

const grammars = {
  typescript: () => import('highlight.js/lib/languages/typescript'),
  javascript: () => import('highlight.js/lib/languages/javascript'),
  html: () => import('highlight.js/lib/languages/xml'),
  css: () => import('highlight.js/lib/languages/css'),
  scss: () => import('highlight.js/lib/languages/scss'),
  json: () => import('highlight.js/lib/languages/json'),
  bash: () => import('highlight.js/lib/languages/bash'),
  csharp: () => import('highlight.js/lib/languages/csharp'),
  python: () => import('highlight.js/lib/languages/python'),
  sql: () => import('highlight.js/lib/languages/sql'),
};
type Language = keyof typeof grammars;
const aliases = new Map<string, Language>([
  ['ts','typescript'], ['js','javascript'], ['xml','html'], ['sh','bash'],
  ['shell','bash'], ['cs','csharp'], ['c#','csharp'], ['py','python'],
]);

export async function highlight(label: string, source: string) {
  const name = label.toLowerCase();
  const language = aliases.get(name) ?? (Object.hasOwn(grammars, name) ? name as Language : undefined);
  if (!language || new TextEncoder().encode(source).length > 8192) return;
  if (!hljs.getLanguage(language)) {
    const grammar = await grammars[language]();
    if (!hljs.getLanguage(language)) hljs.registerLanguage(language, grammar.default);
  }
  return hljs.highlight(source, { language }).value;
}
