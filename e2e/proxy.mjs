import development from '../web/proxy.conf.json' with { type: 'json' };

// Isolate the fixture process from a developer's running API.
development['/api/**'].target = 'http://127.0.0.1:3106';
export default development;
