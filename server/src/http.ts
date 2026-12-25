import { createServer } from 'node:http';
import type { Health } from '../../contracts/chat.js';

export function createApi(provider: Health['provider']) {
  return createServer((request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    if (request.url !== '/api/health') {
      response.writeHead(404).end();
      return;
    }
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end();
      return;
    }
    const health: Health = { status: 'ok', provider };
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(health));
  });
}
