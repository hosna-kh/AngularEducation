import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';

const config = ts.getParsedCommandLineOfConfigFile('web/tsconfig.json', {}, ts.sys);
assert.ok(config);
const program = ts.createProgram(config.fileNames, config.options);
for (const file of program.getSourceFiles()) {
  assert.ok(!file.fileName.replaceAll('\\', '/').includes('/server/src/'), file.fileName);
}

// Exercise the rootDir boundary with a virtual forbidden import. Nothing is written.
const entry = resolve('web/src/main.ts');
const host = ts.createCompilerHost(config.options);
const read = host.readFile;
host.readFile = path => resolve(path) === entry
  ? read(path) + "\nimport '../../server/src/config';"
  : read(path);
const probe = ts.createProgram([entry], config.options, host);
assert.ok(ts.getPreEmitDiagnostics(probe).some(d =>
  d.code === 6059 && ts.flattenDiagnosticMessageText(d.messageText, ' ').includes('server/src/config.ts')),
  'Compiler must reject imports of backend source');

const dir = 'web/dist/web/browser';
const bundles = readdirSync(dir).filter(name => name.endsWith('.js'));
assert.ok(bundles.length > 0);
for (const name of bundles) {
  assert.doesNotMatch(readFileSync(dir + '/' + name, 'utf8'),
    /phase-one-private-canary|AI_PROVIDER|Only mock mode is available/);
}
console.log('Browser import boundary and production secret checks passed.');
