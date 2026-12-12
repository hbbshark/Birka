import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(env) {
  const exports = {}, messages = [];
  const source = ts.transpileModule(fs.readFileSync(new URL('../lib/requests-monitoring.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(source, { exports, process: { env: new Proxy(env, { get(target, key) {
    assert.ok(['VERCEL_ENV', 'BIRKA_MONITORING_DRILL_ENABLED'].includes(key), 'unexpected environment read');
    return target[key];
  } }) }, console: { error: (...args) => messages.push(args) } });
  return { ...exports, messages };
}

test('requests read drill requires exact Preview, opt-in and query; Production ignores it', () => {
  for (const deployment of ['production', 'development', undefined]) {
    const monitor = load({ VERCEL_ENV: deployment, BIRKA_MONITORING_DRILL_ENABLED: 'true' });
    assert.doesNotThrow(() => monitor.simulateRequestsReadFailure('read-error'));
  }
  for (const flag of ['false', '', ' true ', undefined]) {
    const monitor = load({ VERCEL_ENV: 'preview', BIRKA_MONITORING_DRILL_ENABLED: flag });
    assert.doesNotThrow(() => monitor.simulateRequestsReadFailure('read-error'));
  }
  const monitor = load({ VERCEL_ENV: 'preview', BIRKA_MONITORING_DRILL_ENABLED: 'true' });
  for (const query of [undefined, '', 'other']) assert.doesNotThrow(() => monitor.simulateRequestsReadFailure(query));
  assert.throws(() => monitor.simulateRequestsReadFailure('read-error'), /Preview requests read failure drill/);
  assert.equal(monitor.messages.length, 0);
});

test('requests logger emits only a constant product message, without inspecting private errors', () => {
  const monitor = load({});
  monitor.reportRequestsLoadFailure();
  assert.deepEqual(monitor.messages.map(args => [...args]), [['[Birka] /requests: Failed to load service requests']]);
});
