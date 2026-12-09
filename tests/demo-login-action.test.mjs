import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(file, context = {}) {
  const exported = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exported, FormData, ...context });
  return exported;
}
const policy = load('lib/test-login-policy.ts');

function setup({ flag = 'true', host = 'birka-phi.vercel.app', configured = true } = {}) {
  const reads = [], signed = [];
  const env = { NODE_ENV: 'production', BIRKA_DEMO_LOGIN_ENABLED: flag, BIRKA_DEMO_LOGIN_HOSTS: 'birka-phi.vercel.app' };
  if (configured) for (const prefix of ['GUEST_A', 'GUEST_B', 'STAFF']) { env['BIRKA_TEST_' + prefix + '_EMAIL'] = prefix.toLowerCase() + '@example.invalid'; env['BIRKA_TEST_' + prefix + '_PASSWORD'] = 'Synthetic-test-password'; }
  const action = load('app/auth/test-actions.ts', {
    process: { env: new Proxy(env, { get: (object, key) => { reads.push(key); return object[key]; } }) },
    require(name) {
      if (name === 'next/headers') return { headers: async () => ({ get: () => host }) };
      if (name === '@/lib/test-login-policy') return policy;
      if (name === './actions') return { signIn: async (_previous, form) => { signed.push({ email: form.get('email'), password: form.get('password') }); return { notice: 'signed in' }; } };
      throw Error('Unexpected dependency');
    },
  });
  return { action: action.testSignIn, reads, signed };
}

test('demo actions accept only three aliases and keep credentials in the server call', async () => {
  for (const alias of ['guest_a', 'guest_b', 'staff']) {
    const run = setup(); const form = new FormData(); form.set('account', alias);
    form.set('email', 'injected@example.invalid'); form.set('password', 'injected');
    const result = await run.action({}, form);
    assert.equal(result.notice, 'signed in'); assert.equal(run.signed.length, 1);
    assert.equal(run.signed[0].email, alias + '@example.invalid'); assert.equal(run.signed[0].password, 'Synthetic-test-password');
    assert.ok(!JSON.stringify(result).includes('Synthetic-test-password')); assert.ok(!JSON.stringify(result).includes('@example.invalid'));
  }
});

test('disabled demo, wrong hostname and unapproved aliases never read account credentials', async () => {
  for (const [options, alias] of [[{ flag:'false' },'guest_a'],[{ host:'other.vercel.app' },'guest_a'],[{},'__proto__'],[{},'SUPABASE_SERVICE_ROLE_KEY']]) {
    const run = setup(options); const form = new FormData(); form.set('account',alias);
    assert.ok((await run.action({},form)).error); assert.equal(run.signed.length,0);
    assert.ok(!run.reads.some(key => /_(EMAIL|PASSWORD)$/.test(key)));
  }
});

test('missing demo account settings return a useful error without attempting sign in', async () => {
  const run = setup({ configured:false }); const form = new FormData(); form.set('account','staff');
  const result = await run.action({},form);assert.ok(result.error);assert.equal(run.signed.length,0);
});
