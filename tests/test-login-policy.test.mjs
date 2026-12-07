import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = fs.readFileSync(new URL('../lib/test-login-policy.ts', import.meta.url), 'utf8');
const exported = {};
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exported });

test('test login requires development, explicit opt-in and localhost', () => {
  assert.equal(exported.testLoginAllowed('development', 'true', 'localhost:3000'), true);
  assert.equal(exported.testLoginAllowed('development', 'true', '127.0.0.1:3103'), true);
  for (const [mode, flag, host] of [
    ['production', 'true', 'localhost:3000'], ['test', 'true', 'localhost'],
    ['development', undefined, 'localhost'], ['development', 'false', 'localhost'],
    ['development', 'true', 'example.com'], ['development', 'true', 'localhost.evil.test'],
    ['development', 'true', null],
  ]) assert.equal(exported.testLoginAllowed(mode, flag, host), false);
});

test('account selector cannot address arbitrary environment variables', () => {
  assert.equal(exported.testAccountPrefix('guest_a'), 'BIRKA_TEST_GUEST_A');
  assert.equal(exported.testAccountPrefix('staff'), 'BIRKA_TEST_STAFF');
  for (const alias of ['__proto__', 'constructor', 'SUPABASE_SERVICE_ROLE_KEY', '../staff', '']) assert.equal(exported.testAccountPrefix(alias), null);
});
