import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '*.check.ts',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4200', viewport: {width:1440,height:960}, reducedMotion:'reduce' },
  projects: [
    {name:'Edge',use:{browserName:'chromium',channel:'msedge'}},
    {name:'Firefox',testMatch:'desktop.check.ts',use:{browserName:'firefox'}},
    {name:'WebKit',testMatch:'desktop.check.ts',use:{browserName:'webkit'}},
  ],
  webServer: [
    {command:'npm run server',cwd:'../..',url:'http://127.0.0.1:3000/api/health'},
    {command:'npm run web',cwd:'../..',url:'http://127.0.0.1:4200',timeout:90000},
  ],
});
