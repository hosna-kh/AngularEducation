import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  use: {
    baseURL: 'http://127.0.0.1:4200',
    channel: 'msedge',
  },
  webServer: [
    {
      command: 'node e2e/mock-server.mjs',
      cwd: '..',
      env: { AI_PROVIDER: 'mock', PORT: '3106', API_KEY: 'phase-one-private-canary',
        MAX_STREAMS: '1', MOCK_DELAY_MS: '100', REQUESTS_PER_MINUTE: '30' },
      url: 'http://127.0.0.1:3106/api/health',
    },
    {
      command: 'npm run start -w web -- --proxy-config ../e2e/proxy.mjs',
      cwd: '..',
      url: 'http://127.0.0.1:4200',
      timeout: 90000,
    },
  ],
});
