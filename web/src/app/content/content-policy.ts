export type Policy = { kind: 'assistant' } | { kind: 'editorial'; images: readonly string[] };

export function linkTarget(value: string, policy: Policy): string | undefined {
  if (policy.kind === 'editorial' && /^#[\p{L}\p{N}_-]+$/u.test(value)) return value;
  if (!/^https:\/\//i.test(value) || /[\s\\\u0000-\u001f]|&#/.test(value)) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Invalid links render as their label. */ }
}

export function imageSource(value: string, policy: Policy): string | undefined {
  if (policy.kind === 'editorial' && policy.images.includes(value) &&
      /^\/articles\/(?:[\w-]+\/)*[\w-]+\.(?:png|webp|jpe?g|avif)$/i.test(value)) return value;
}
