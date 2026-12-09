import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = fs.readFileSync(new URL('../lib/test-login-policy.ts', import.meta.url), 'utf8');
const exported = {};
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exported });

test('test login requires development and opt-in for localhost or private LAN IPv4', () => {
  assert.equal(exported.testLoginAllowed('development', 'true', 'localhost:3000'), true);
  assert.equal(exported.testLoginAllowed('development', 'true', '127.0.0.1:3103'), true);
  for (const host of ['192.168.1.10:3000', '10.0.0.2', '172.16.0.1:3000', '172.31.255.254:65535']) {
    assert.equal(exported.testLoginAllowed('development', 'true', host), true, host);
    assert.equal(exported.testLoginAllowed('production', 'true', host), false, host);
    assert.equal(exported.testLoginAllowed('development', 'false', host), false, host);
  }
  for (const [mode, flag, host] of [
    ['production', 'true', 'localhost:3000'], ['test', 'true', 'localhost'],
    ['development', undefined, 'localhost'], ['development', 'false', 'localhost'],
    ['development', 'true', 'example.com'], ['development', 'true', 'localhost.evil.test'],
    ['development', 'true', null],
    ...['8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.1.1', '192.168.999.1',
      '192.168.01.1', '192.168.1.1.evil.test', '192.168.1.1:65536', '192.168.1.1:0',
      '0.0.0.0', '127.0.0.2', '192.168.1.1:3000:3000'].map(host => ['development', 'true', host]),
  ]) assert.equal(exported.testLoginAllowed(mode, flag, host), false);
});

test('account selector cannot address arbitrary environment variables', () => {
  assert.equal(exported.testAccountPrefix('guest_a'), 'BIRKA_TEST_GUEST_A');
  assert.equal(exported.testAccountPrefix('staff'), 'BIRKA_TEST_STAFF');
  for (const alias of ['__proto__', 'constructor', 'SUPABASE_SERVICE_ROLE_KEY', '../staff', '']) assert.equal(exported.testAccountPrefix(alias), null);
});
