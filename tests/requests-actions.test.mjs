// Isolated actions tests. No .env, Supabase credentials or live database access.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));

const id = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const version = '2026-12-07T15:00:00.000000+00:00';

function load(file, dependencies = {}) {
  const filename = path.resolve(testDirectory, '..', file);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  vm.runInNewContext(source, {
    exports: loadedModule.exports, module: loadedModule,
    require(name) {
      if (Object.hasOwn(dependencies, name)) return dependencies[name];
      throw new Error('Unexpected dependency: ' + name);
    },
    FormData, Date, Number, String, Object, Array, Intl,
  }, { filename });
  return loadedModule.exports;
}
const validation = load('lib/requests.ts');

function setup({ staff = false, guest = true, results = [], throws = false } = {}) {
  const calls = [];
  let authCalls = 0;
  const queue = [...results];
  const supabase = { from(table) {
    const chain = {};
    calls.push(['from', table]);
    for (const method of ['select', 'eq', 'insert', 'update', 'delete']) chain[method] = (...args) => {
      calls.push([method, ...args]); return chain;
    };
    for (const method of ['single', 'maybeSingle']) chain[method] = async () => {
      if (!queue.length) throw new Error('Missing fixture');
      return queue.shift();
    };
    return chain;
  } };
  const actions = load('app/requests/actions.ts', {
    '@/lib/requests': validation,
    '@/lib/requests-server': { requestContext: async () => {
      authCalls++;
      if (throws) throw new Error('synthetic offline');
      return guest ? { supabase, userId, staff } : null;
    } },
    'next/cache': { revalidatePath: p => calls.push(['revalidatePath', p]) },
  });
  return { actions, calls, authCalls: () => authCalls };
}
function form(values = {}) {
  const result = new FormData();
  for (const [key, value] of Object.entries({ id, version, quantity: '2', comment: 'Учебная заявка', ...values })) result.set(key, value);
  return result;
}
const ok = data => ({ data, error: null });

test('invalid quantity/comment cannot reach Auth or INSERT even bypassing HTML', async () => {
  for (const values of [{ quantity: '0' }, { quantity: '7' }, { quantity: '1.5' }, { quantity: '1e0' }, { comment: 'x'.repeat(501) }]) {
    const run = setup();
    assert.ok((await run.actions.createServiceRequest({}, form(values))).error);
    assert.equal(run.authCalls(), 0);
    assert.equal(run.calls.length, 0);
  }
});

test('anonymous create/update/delete never issue database mutations', async () => {
  const run = setup({ guest: false });
  for (const action of Object.values(run.actions)) assert.ok((await action({}, form({ confirm: 'delete' }))).error);
  assert.equal(run.authCalls(), 3);
  assert.equal(run.calls.length, 0);
});

test('create derives owner and service; rejects injected room/price/status/owner by excluding them', async () => {
  const run = setup({ results: [ok({ id: 'service-from-db' }), ok({ id })] });
  const result = await run.actions.createServiceRequest({}, form({ user_id: 'attacker', service_id: 'other', unit_price: '0', room_number: '999', status: 'completed' }));
  assert.equal(result.savedId, id);
  assert.deepEqual(JSON.parse(JSON.stringify(run.calls.find(c => c[0] === 'insert')[1])), {
    user_id: userId, service_id: 'service-from-db', quantity: 2, comment: 'Учебная заявка',
  });
});

test('inactive service and database constraint error never report success', async () => {
  const inactive = setup({ results: [ok(null)] });
  assert.ok((await inactive.actions.createServiceRequest({}, form())).error);
  const rejected = setup({ results: [ok({ id: 'service' }), { data: null, error: { code: '23514', message: 'raw SQL detail must not escape' } }] });
  const result = await rejected.actions.createServiceRequest({}, form());
  assert.ok(result.error);
  assert.equal(result.savedId, undefined);
  assert.ok(!result.error.includes('raw SQL'));
});

test('guest cannot edit or delete another owner or accepted request', async () => {
  for (const current of [{ user_id: 'other-user', status: 'pending' }, { user_id: userId, status: 'in_progress' }]) {
    for (const name of ['updateServiceRequest', 'deleteServiceRequest']) {
      const run = setup({ results: [ok(current)] });
      assert.ok((await run.actions[name]({}, form({ confirm: 'delete' }))).error);
      assert.ok(!run.calls.some(c => c[0] === 'update' || c[0] === 'delete'));
    }
  }
});

test('guest cannot change status, staff cannot submit a made-up status', async () => {
  for (const staff of [false, true]) {
    const run = setup({ staff, results: [ok({ user_id: userId, status: 'pending' })] });
    assert.ok((await run.actions.updateServiceRequest({}, form({ status: staff ? 'invalid' : 'completed' }))).error);
    assert.ok(!run.calls.some(c => c[0] === 'update'));
  }
});

test('guest update uses id + updated_at and never mass-updates or assigns extra fields', async () => {
  const run = setup({ results: [ok({ user_id: userId, status: 'pending' }), ok({ id })] });
  assert.equal((await run.actions.updateServiceRequest({}, form({ unit_price: '0' }))).savedId, id);
  assert.deepEqual(JSON.parse(JSON.stringify(run.calls.find(c => c[0] === 'update')[1])), { quantity: 2, comment: 'Учебная заявка' });
  assert.ok(run.calls.some(c => c[0] === 'eq' && c[1] === 'id' && c[2] === id));
  assert.ok(run.calls.some(c => c[0] === 'eq' && c[1] === 'updated_at' && c[2] === version));
});

test('staff may change another guest request status', async () => {
  const run = setup({ staff: true, results: [ok({ user_id: 'other', status: 'in_progress' }), ok({ id })] });
  assert.equal((await run.actions.updateServiceRequest({}, form({ status: 'completed' }))).savedId, id);
  assert.equal(run.calls.find(c => c[0] === 'update')[1].status, 'completed');
});

test('stale or RLS-hidden mutation with zero returned rows is an error', async () => {
  for (const name of ['updateServiceRequest', 'deleteServiceRequest']) {
    const run = setup({ results: [ok({ user_id: userId, status: 'pending' }), ok(null)] });
    const result = await run.actions[name]({}, form({ confirm: 'delete' }));
    assert.ok(result.error);
    assert.equal(result.savedId, undefined);
    assert.ok(!run.calls.some(c => c[0] === 'revalidatePath'));
  }
});

test('delete requires confirmation and performs DELETE of exactly one version', async () => {
  const absent = setup();
  assert.ok((await absent.actions.deleteServiceRequest({}, form())).error);
  assert.equal(absent.authCalls(), 0);
  const run = setup({ results: [ok({ user_id: userId, status: 'pending' }), ok({ id })] });
  assert.equal((await run.actions.deleteServiceRequest({}, form({ confirm: 'delete' }))).savedId, id);
  assert.equal(run.calls.filter(c => c[0] === 'delete').length, 1);
  assert.ok(run.calls.some(c => c[0] === 'eq' && c[1] === 'updated_at' && c[2] === version));
});

test('offline context returns friendly errors without private diagnostics', async () => {
  const run = setup({ throws: true });
  for (const action of Object.values(run.actions)) {
    const result = await action({}, form({ confirm: 'delete' }));
    assert.ok(result.error && !result.error.includes('synthetic offline'));
    assert.equal(result.savedId, undefined);
  }
});
