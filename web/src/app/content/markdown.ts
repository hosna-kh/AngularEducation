import { marked, type Token, type Tokens } from 'marked';

export interface Block {
  token: Token;
  id?: string;
}

const fences = new WeakMap<Tokens.Code, { closed: boolean; source: string }>();

export function fence(code: Tokens.Code) {
  const cached = fences.get(code);
  if (cached) return cached;
  const result = readFence(code);
  fences.set(code, result);
  return result;
}

function readFence(code: Tokens.Code) {
  const opening = /^ {0,3}(`{3,}|~{3,})[^\n]*(?:\n|$)/.exec(code.raw);
  if (!opening) return { closed: true, source: code.text };
  const delimiter = opening[1]!;
  const body = code.raw.slice(opening[0].length);
  const close = new RegExp('(?:^|\\r?\\n) {0,3}' + delimiter[0] + '{' + delimiter.length + ',}[ \\t]*(?:\\r?\\n)*$').exec(body);
  return { closed: !!close, source: close ? body.slice(0, close.index) : body };
}

function literal(raw: string): Token {
  return { type: 'text', raw, text: raw, literal: true };
}

// One instance per view. Revisit only the last ambiguous block on each tick.
export class MarkdownBuffer {
  private stable: Block[] = [];
  private prefix = '';
  private previous = '';

  render(text: string, final: boolean, headingIds: readonly string[] = []): Block[] {
    if (final || !text.startsWith(this.previous)) {
      this.stable = [];
      this.prefix = '';
    }
    this.previous = text;
    const tail = text.slice(this.prefix.length);
    let tokens: Token[];
    try {
      if (!final && new TextEncoder().encode(tail).length > 8192) {
        return [...this.stable, { token: literal(tail) }];
      }
      tokens = marked.lexer(tail);
    } catch {
      return [...this.stable, { token: literal(tail) }];
    }
    let heading = this.stable.filter(b => b.token.type === 'heading').length;
    const blocks: Block[] = [];
    let offset = 0;
    for (const token of tokens) {
      // Marked normalizes CRLF. Retain the original bytes for fenced copy.
      const raw = tail.slice(offset, offset + token.raw.length);
      const original = raw === token.raw ? raw : originalSlice(tail.slice(offset), token.raw);
      offset += original.length;
      if (original.includes('\r')) {
        token.raw = original;
        if (token.type === 'list' || token.type === 'blockquote') restoreNestedLines(token);
      }
      if (token.type === 'space') continue;
      const id = token.type === 'heading' ? headingIds[heading++] : undefined;
      blocks.push({ token, id });
    }
    if (!final && blocks.length > 1 && tokens.map(t => t.raw).join('') === tail) {
      const last = blocks.at(-1)!;
      const lastIndex = tokens.indexOf(last.token);
      this.prefix += tokens.slice(0, lastIndex).map(t => t.raw).join('');
      this.stable = [...this.stable, ...blocks.slice(0, -1)];
      return [...this.stable, last];
    }
    return [...this.stable, ...blocks];
  }
}

// Marked strips container markers before lexing nested fences. Match those
// de-indented lines in document order and restore only the original separators.
function restoreNestedLines(container: Token) {
  const lines = container.raw.split(/(?<=\n)/);
  let cursor = 0;
  marked.walkTokens([container], token => {
    if (token.type !== 'code') return;
    const parts = token.raw.split('\n');
    const start = lines.findIndex((line, index) =>
      index >= cursor && line.replace(/\r?\n$/, '').endsWith(parts[0]!));
    if (start < 0) return;
    token.raw = parts.map((part, i) => {
      if (i === parts.length - 1) return part;
      return part + (lines[start + i]?.endsWith('\r\n') ? '\r\n' : '\n');
    }).join('');
    cursor = start + parts.length - Number(parts.at(-1) === '');
  });
}

function originalSlice(source: string, normalized: string) {
  let index = 0;
  for (let i = 0; i < normalized.length; i++) {
    if (source.startsWith('\r\n', index)) index++;
    index++;
  }
  return source.slice(0, index);
}
