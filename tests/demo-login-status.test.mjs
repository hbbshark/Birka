import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

test('Preview diagnostic reports policy booleans only and is absent outside Preview', async () => {
  const code = ts.transpileModule(fs.readFileSync(new URL('../app/api/demo-login-status/route.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const policySource = ts.transpileModule(fs.readFileSync(new URL('../lib/test-login-policy.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const policy = { exports: {} }; vm.runInNewContext(policySource, { exports: policy.exports });
  const env = { VERCEL_ENV: 'preview', NODE_ENV: 'production', BIRKA_DEMO_LOGIN_ENABLED: 'true', BIRKA_DEMO_LOGIN_HOSTS: 'demo.example.invalid' };
  const loaded = { exports: {} };
  vm.runInNewContext(code, { exports: loaded.exports, process: { env: new Proxy(env, { get(target, key) { assert.ok(Object.hasOwn(target, key), 'unexpected environment read'); return target[key]; } }) }, Response, require: () => policy.exports });
  const request = new Request('https://demo.example.invalid/api/demo-login-status', { headers: { host: 'demo.example.invalid' } });
  const response = await loaded.exports.GET(request);
  const body = await response.json();
  assert.deepEqual(Object.keys(body).sort(), ['diagnostic','enabled','host','hostAllowed','hostsConfigured','productionMode','shouldShowButtons'].sort());
  assert.equal(body.shouldShowButtons, true);
  assert.match(response.headers.get('cache-control'), /no-store/);
  env.BIRKA_DEMO_LOGIN_ENABLED = 'false'; assert.equal((await (await loaded.exports.GET(request)).json()).shouldShowButtons, false);
  env.BIRKA_DEMO_LOGIN_ENABLED = 'true'; env.BIRKA_DEMO_LOGIN_HOSTS = 'other.example.invalid';
  assert.equal((await (await loaded.exports.GET(request)).json()).hostAllowed, false);
  for (const mode of ['production', 'development']) { env.VERCEL_ENV = mode; assert.equal((await loaded.exports.GET(request)).status, 404); }
});
