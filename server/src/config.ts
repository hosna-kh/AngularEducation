export function readConfig(env: NodeJS.ProcessEnv) {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT');
  }
  if ((env.AI_PROVIDER ?? 'mock') !== 'mock') {
    throw new Error('Only mock mode is available');
  }
  return { host: '127.0.0.1', port, provider: 'mock' } as const;
}
