import { createServer } from 'node:http';
import type { Health } from '../../contracts/chat.js';
import { MockProvider } from './ai/mock.js';
import type { Provider } from './ai/provider.js';
import { publicConfig, type Config } from './config.js';
import { chat, rejectRequest } from './http/chat.js';
import { Failure } from './errors.js';
import { Limits } from './http/limits.js';

export function createApi(config: Config, provider: Provider = new MockProvider(config.delayMs)) {
  const limits = new Limits(config);
  const pending = new Set<AbortController>();
  let closing = false;
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const hosts = [req.socket.localPort, config.webPort].flatMap(port =>
      [`127.0.0.1:${port}`, `localhost:${port}`]);
    if (!hosts.includes(req.headers.host ?? '') ||
        (req.headers.origin !== undefined && !hosts.some(host => req.headers.origin === 'http://' + host))) {
      return rejectRequest(res, new Failure('forbidden'));
    }
    const url = req.url;
    if (url !== '/api/health' && url !== '/api/ai/chat' && url !== '/api/ai/config') {
      res.writeHead(404).end();
      return;
    }
    const method = url === '/api/ai/chat' ? 'POST' : 'GET';
    if (req.method !== method) {
      res.setHeader('Allow', method);
      return rejectRequest(res, new Failure('method'));
    }
    if (url === '/api/ai/chat') {
      if (closing) return rejectRequest(res, new Failure('cancelled'));
      const controller = new AbortController();
      pending.add(controller);
      void chat(req, res, config, provider, limits, controller)
        .catch(() => res.destroy())
        .finally(() => pending.delete(controller));
      return;
    }
    const health: Health = { status:'ok', provider:config.provider };
    res.writeHead(200, { 'Content-Type':'application/json' });
    res.end(JSON.stringify(url === '/api/health' ? health : publicConfig(config)));
  });
  server.setTimeout(Math.min(config.bodyTimeoutMs + config.timeoutMs, 2 ** 31 - 1));
  return Object.assign(server, {
    activeStreams: () => limits.activeStreams,
    shutdown() {
      if (closing) return;
      closing = true;
      server.close();
      for (const controller of pending) controller.abort(new Failure('cancelled'));
      const timer = setTimeout(() => server.closeAllConnections(), config.graceMs);
      timer.unref();
      server.once('close', () => clearTimeout(timer));
    },
  });
}
