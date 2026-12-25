import test from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../dist/server/src/config.js';
import { createApi } from '../dist/server/src/http.js';

test('loopback mock defaults and invalid overrides', () => {
  const {host,port,provider} = readConfig({});
  assert.deepEqual({host,port,provider}, { host: '127.0.0.1', port: 3000, provider: 'mock' });
  assert.throws(() => readConfig({ AI_PROVIDER: 'live' }));
  assert.throws(() => readConfig({ PORT: '65536' }));
});

test('health exposes only safe fields', async t => {
  const server = createApi(readConfig({}));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(base + '/api/health');
  assert.deepEqual(await response.json(), { status: 'ok', provider: 'mock' });
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.equal((await fetch(base + '/api/health', { method: 'POST' })).status, 405);
  assert.equal((await fetch(base + '/api/ai/chat')).status, 405);
});
