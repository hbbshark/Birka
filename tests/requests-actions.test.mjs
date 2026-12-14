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
const serviceConfig = load('lib/service-order.ts');

test('order action redirects only a confirmed save to its own service receipt', async () => {
  for (const slug of Object.keys(serviceConfig.serviceDefinitions)) {
    let target;
    const handler = load('app/requests/create-order.ts', {
      './actions': { createServiceRequest: async () => ({ savedId: id }) },
      '@/lib/service-order': serviceConfig, '@/lib/requests': validation,
      'next/navigation': { RedirectType: { replace: 'replace' }, redirect: (url, type) => { target = { url, type }; throw new Error('test redirect'); } },
    });
    await assert.rejects(() => handler.submitServiceOrder({}, form({ service_slug: slug })), /test redirect/);
    assert.deepEqual(target, { url: `/services/${slug}?receipt=${id}`, type: 'replace' });
  }
  const handler = load('app/requests/create-order.ts', {
    './actions': { createServiceRequest: async () => ({ error: 'Not saved' }) },
    '@/lib/service-order': serviceConfig, '@/lib/requests': validation,
    'next/navigation': { RedirectType: {}, redirect: () => { throw new Error('must not redirect'); } },
  });
  assert.equal((await handler.submitServiceOrder({}, form())).error, 'Not saved');
});

test('receipt read validates id and scopes both owner and service, including staff sessions', async () => {
  const { getServiceReceipt } = load('lib/service-receipt.ts', { './requests': validation });
  const stored = { id, user_id: userId, slug: 'blanket', quantity: 2, unit_price: 100, total_amount: 200 };
  const calls = [];
  const provider = { from(table) {
    assert.equal(table, 'service_requests');
    const filters = {};
    const chain = { select: columns => { calls.push(columns); return chain; }, eq: (key, value) => { filters[key] = value; return chain; }, returns: () => chain,
      maybeSingle: async () => ({ error: null, data: filters.id === id && filters.user_id === userId && filters['service.slug'] === stored.slug ? stored : null }) };
    return chain;
  } };
  assert.equal(await getServiceReceipt(provider, userId, 'blanket', 'invalid'), null);
  assert.equal(calls.length, 0);
  assert.equal(await getServiceReceipt(provider, 'other-owner', 'blanket', id), null);
  assert.equal(await getServiceReceipt(provider, userId, 'pillow', id), null);
  const receipt = await getServiceReceipt(provider, userId, 'blanket', id);
  assert.equal(receipt.savedId, id); assert.equal(receipt.savedTotal, 200); assert.equal(receipt.savedQuantity, 2);
  assert.ok(calls.every(columns => columns.includes('service:services!inner(slug)')));
});

function setup({ staff = false, guest = true, results = [], throws = false } = {}) {
  const calls = [];
  let authCalls = 0;
  const queue = [...results];
  const supabase = { from(table) {
    const chain = {};
    calls.push(['from', table]);
    for (const method of ['select', 'eq', 'insert', 'update', 'delete', 'returns']) chain[method] = (...args) => {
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
    '@/lib/service-order': serviceConfig,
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
  for (const [key, value] of Object.entries({ id, version, service_slug: 'pillow', quantity: '2', comment: 'Учебная заявка', ...values })) result.set(key, value);
  return result;
}
const ok = data => ({ data: data?.user_id ? { service: { slug: "pillow" }, requested_time: null, ...data } : data, error: null });

test('nine units accepted for counted services, other services stay single', () => {
  for (const [slug, service] of Object.entries(serviceConfig.serviceDefinitions)) {
    const validate = n => serviceConfig.validateServiceDetails(slug, String(n), "Тест", service.initialTime ?? "");
    assert.equal(validate(1), undefined);
    assert.equal(Boolean(validate(9)), !service.quantityLabel);
    assert.ok(validate(10));
  }
});

test('retry with the same submission key returns the owner receipt without a second insert', async () => {
  const token = 'a'.repeat(32);
  const run = setup({ results: [ok({ id }), {data:null,error:{code:'23505'}}, ok({id})] });
  const result = await run.actions.createServiceRequest({}, form({ submission_key:token, quantity:'9' }));
  assert.equal(result.savedId, id);
  assert.equal(run.calls.filter(c=>c[0]==='insert').length,1);
  assert.ok(run.calls.some(c=>c[0]==='eq' && c[1]==='submission_key' && c[2]===token));
  assert.ok(run.calls.some(c=>c[0]==='eq' && c[1]==='user_id' && c[2]===userId));
});

test('invalid quantity/comment cannot reach Auth or INSERT even bypassing HTML', async () => {
  for (const values of [{ quantity: '0' }, { quantity: '10' }, { quantity: '1.5' }, { quantity: '1e0' }, { comment: 'x'.repeat(501) }]) {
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


test('all catalogue services validate and use the exact server-selected service', async () => {
  for (const [slug, definition] of Object.entries(serviceConfig.serviceDefinitions)) {
    const run = setup({ results: [ok({ id: 'service-' + slug }), ok({ id, pricing_pending: ['early','late'].includes(slug), requested_time: definition.timeLabel ? '10:30:00' : null })] });
    const values = { service_slug: slug, quantity: definition.quantityLabel ? '2' : '1', comment: 'Учебные детали', ...(definition.timeLabel ? { requested_time: '10:30' } : {}), service_id: 'injected', pricing_pending: 'false' };
    const result = await run.actions.createServiceRequest({}, form(values));
    assert.equal(result.savedId, id, slug);
    assert.ok(run.calls.some(call => call[0] === 'eq' && call[1] === 'slug' && call[2] === slug));
    const payload = run.calls.find(call => call[0] === 'insert')[1];
    assert.equal(payload.service_id, 'service-' + slug);
    assert.equal(payload.pricing_pending, undefined);
    assert.equal(payload.requested_time, definition.timeLabel ? '10:30' : undefined);
  }
});

test('invalid slug, fixed quantity, required details and times cannot reach Auth/DB', async () => {
  for (const values of [
    { service_slug: '__proto__' }, { service_slug: 'other' },
    { service_slug: 'wifi', quantity: '1', comment: ' ' },
    { service_slug: 'cleaning', quantity: '1', requested_time: '07:59' },
    { service_slug: 'breakfast', requested_time: '24:00' },
    { service_slug: 'early', quantity: '1' },
    { service_slug: 'cleaning', quantity: '2', requested_time: '10:00' },
    { service_slug: 'pillow', requested_time: '10:00' },
  ]) {
    const run = setup(); assert.ok((await run.actions.createServiceRequest({}, form(values))).error, JSON.stringify(values));
    assert.equal(run.authCalls(), 0);
  }
});

test('editing a timed service validates the real stored service instead of an injected slug', async () => {
  const run = setup({ results: [ok({ user_id: userId, status: 'pending', service: { slug: 'cleaning' }, requested_time: '10:00:00' }), ok({ id })] });
  assert.equal((await run.actions.updateServiceRequest({}, form({ quantity: '1', requested_time: '11:30', service_slug: 'pillow' }))).savedId,id);
  assert.equal(run.calls.find(call=>call[0]==='update')[1].requested_time,'11:30');
});


test('legacy schema keeps pillow create working with an old projection; other slugs fail closed', async () => {
  const missing = { data: null, error: { code: '42703' } };
  const run = setup({ results: [missing, ok({ id: 'legacy-pillow' }), ok({ id, quantity: 2, unit_price: 100, total_amount: 200 })] });
  assert.equal((await run.actions.createServiceRequest({}, form())).savedId,id);
  assert.ok(run.calls.some(c=>c[0]==='select' && c[1]==='id,quantity,unit_price,total_amount'));
  const other=setup({ results:[missing] });
  assert.ok((await other.actions.createServiceRequest({},form({service_slug:'linen'}))).error);
  assert.ok(!other.calls.some(c=>c[0]==='insert'));
});


test('cosmetics/minibar allow an empty comment; Wi-Fi still needs problem details', async () => {
  for (const slug of ['toiletries', 'minibar']) {
    const run = setup({ results: [ok({ id: 'service-' + slug }), ok({ id })] });
    assert.equal((await run.actions.createServiceRequest({}, form({ service_slug: slug, quantity: '1', comment: '' }))).savedId, id);
  }
  const run = setup();
  assert.ok((await run.actions.createServiceRequest({}, form({ service_slug: 'wifi', quantity: '1', comment: '' }))).error);
  assert.equal(run.authCalls(), 0);
});

function adminSetup({ staff = true, status = 'pending', error = false, missing = false, stale = false, offline = false } = {}) {
  const calls = [];
  let reading = true;
  const supabase = { from(table) {
    calls.push(['from', table]);
    const chain = {};
    for (const method of ['select', 'eq', 'update']) chain[method] = (...args) => { calls.push([method, ...args]); if (method === 'update') reading = false; return chain; };
    chain.maybeSingle = async () => reading ? { data: missing ? null : { status, updated_at: version }, error: error ? { code: 'synthetic' } : null } : { data: stale ? null : { id }, error: error ? { code: 'synthetic' } : null };
    return chain;
  } };
  const actions = load('app/admin/actions.ts', {
    '@/lib/requests': validation,
    '@/lib/requests-server': { requestContext: async () => { if (offline) throw new Error('private connection detail'); return staff === null ? null : { staff, supabase, userId }; } },
    'next/cache': { revalidatePath: path => calls.push(['revalidatePath', path]) },
  });
  return { action: actions.changeRequestStatus, calls };
}

test('only staff can run admin actions; guests cannot access a row even by id', async () => {
  for (const staff of [false, null]) {
    const run = adminSetup({ staff });
    assert.ok((await run.action({}, form({ status: 'in_progress' }))).error);
    assert.equal(run.calls.length, 0);
  }
});

test('admin actions implement permitted transitions and mutate status only', async () => {
  for (const [status, target] of [['pending','in_progress'],['in_progress','paused'],['paused','in_progress'],['in_progress','completed'],['in_progress','cancelled'],['paused','completed'],['paused','cancelled']]) {
    const run = adminSetup({ status });
    assert.equal((await run.action({}, form({ status: target, user_id: 'injected', unit_price: '0', quantity: '6', comment: 'replace' }))).savedId, id);
    assert.deepEqual(JSON.parse(JSON.stringify(run.calls.find(call => call[0] === 'update')[1])), { status: target });
    for (const [key, value] of [['id',id],['status',status],['updated_at',version]]) assert.ok(run.calls.some(call => call[0] === 'eq' && call[1] === key && call[2] === value));
    assert.ok(run.calls.some(call => call[0] === 'revalidatePath' && call[1] === '/admin'));
    assert.ok(run.calls.some(call => call[0] === 'revalidatePath' && call[1] === '/requests'));
  }
});

test('admin cannot reopen final requests, skip taking work or submit invalid identity/status', async () => {
  for (const status of ['completed','cancelled','pending']) for (const target of ['pending','in_progress','paused','completed','cancelled','made-up']) {
    if (status === 'pending' && target === 'in_progress') continue;
    const run = adminSetup({ status });
    assert.ok((await run.action({}, form({ status: target }))).error);
    assert.ok(!run.calls.some(call => call[0] === 'update'));
  }
  for (const values of [{id:'wrong'}, {version:'wrong'}, {status:'made-up'}]) {
    const run = adminSetup(); assert.ok((await run.action({}, form({status:'in_progress',...values}))).error);
    assert.equal(run.calls.length,0);
  }
});

test('admin stale/missing/failed reads and offline calls never claim status was saved', async () => {
  for (const options of [{ stale:true }, { missing:true }, { error:true }, { offline:true }]) {
    const run = adminSetup(options);const result = await run.action({}, form({status:'in_progress'}));
    assert.ok(result.error); assert.equal(result.savedId,undefined);assert.ok(!result.error.includes('private connection detail'));
    assert.ok(!run.calls.some(call => call[0] === 'revalidatePath'));
  }
});
