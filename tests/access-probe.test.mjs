import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { accessReport, runAccessProbe } from '../scripts/access-probe.mjs';

const actors = {
  USER_A: { id: '11111111-1111-4111-8111-111111111111', token: 'SYNTHETIC_TOKEN_A' },
  USER_B: { id: '22222222-2222-4222-8222-222222222222', token: 'SYNTHETIC_TOKEN_B' },
  STAFF: { id: '33333333-3333-4333-8333-333333333333', token: 'SYNTHETIC_TOKEN_STAFF' },
};
const serviceId = '44444444-4444-4444-8444-444444444444';

function provider({ leakRead = false, leakPatch = false, breakWrite = false, wrongStaff = false } = {}) {
  const rows = new Map();
  const requests = [];
  let time = Date.now();
  const request = async (target, options) => {
    const url = new URL(target);
    const actor = Object.keys(actors).find(alias => options.headers.Authorization === `Bearer ${actors[alias].token}`);
    const body = options.body ? JSON.parse(options.body) : {};
    requests.push({ actor, method: options.method, path: url.pathname, id: url.searchParams.get('id') });
    const send = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
    const denied = () => send(403, { code: '42501', message: 'private error must not escape' });
    if (!actor) return denied();
    if (url.pathname.endsWith('/profiles')) {
      if (options.method === 'PATCH') return denied();
      return send(200, [{ id: actors[actor].id, role: actor === 'STAFF' && !wrongStaff ? 'staff' : 'guest' }]);
    }
    if (url.pathname.endsWith('/services')) return send(200, [{ id: serviceId }]);
    const filter = url.searchParams.get('id');
    let selected = [...rows.values()].filter(row => !filter || (filter.startsWith('eq.') ? row.id === filter.slice(3) : filter.includes(row.id)));
    const owned = row => actor === 'STAFF' || row.user_id === actors[actor].id;
    if (options.method === 'GET') return send(200, selected.filter(row => leakRead || owned(row)));
    if (options.method === 'POST') {
      if (breakWrite && body.quantity === 1) throw new Error('synthetic network failure');
      if (body.quantity < 1 || body.quantity > 6) return send(400, { code: '23514' });
      const row = { ...body, id: randomUUID(), status: 'pending', unit_price: 100, room_number: '312', total_amount: 100 * body.quantity, updated_at: new Date(++time).toISOString() };
      rows.set(row.id, row); return send(201, [row]);
    }
    selected = selected.filter(row => (owned(row) || (leakPatch && options.method === 'PATCH')) && (actor === 'STAFF' || row.status === 'pending'));
    if (options.method === 'PATCH') {
      if (Object.hasOwn(body, 'unit_price') || Object.hasOwn(body, 'room_number') || Object.hasOwn(body, 'user_id')) return denied();
      if (body.status && actor !== 'STAFF') return denied();
      if (body.comment?.length > 500) return send(400, { code: '23514' });
      selected.forEach(row => Object.assign(row, body, { updated_at: new Date(++time).toISOString() }));
      return send(200, selected);
    }
    if (options.method === 'DELETE') { selected.forEach(row => rows.delete(row.id)); return send(200, selected); }
    return send(400, {});
  };
  return { request, rows, requests };
}

test('access probe handles a compliant synthetic provider, checks rows and redacts report', async () => {
  const mock = provider();
  const result = await runAccessProbe({ url: 'https://synthetic.invalid', key: 'PRIVATE_INPUT_KEY', actors, request: mock.request });
  assert.equal(result.passed, true);
  assert.ok(result.records.length >= 24);
  assert.equal(mock.rows.size, 0);
  assert.ok(mock.requests.filter(row => row.method === 'DELETE').every(row => row.id?.startsWith('eq.')));
  const report = accessReport(result);
  for (const value of [...Object.values(actors).flatMap(actor => [actor.id, actor.token]), serviceId, 'PRIVATE_INPUT_KEY', 'private error must not escape']) assert.ok(!report.includes(value));
  assert.ok(report.includes('200'));
  assert.ok(report.includes('[]'));
});

test('access probe detects read leakage instead of mistaking 200 for successful RLS', async () => {
  const mock = provider({ leakRead: true });
  const result = await runAccessProbe({ url: 'https://synthetic.invalid', key: 'test', actors, request: mock.request });
  assert.equal(result.passed, false);
  assert.ok(result.records.some(row => row.name === 'USER_A не читает USER_B' && !row.passed));
  assert.equal(mock.rows.size, 0);
});

test('access probe detects a cross-owner PATCH even if the request returns HTTP 200', async () => {
  const mock = provider({ leakPatch: true });
  const result = await runAccessProbe({ url: 'https://synthetic.invalid', key: 'test', actors, request: mock.request });
  assert.equal(result.passed, false);
  assert.ok(result.records.some(row => row.name.startsWith('USER_A не меняет USER_B') && !row.passed));
});

test('wrong staff role and network errors produce incomplete FAIL, never a fake PASS', async () => {
  for (const options of [{ wrongStaff: true }, { breakWrite: true }]) {
    const mock = provider(options);
    const result = await runAccessProbe({ url: 'https://synthetic.invalid', key: 'test', actors, request: mock.request });
    assert.equal(result.passed, false);
    assert.equal(result.complete, false);
    assert.ok(!accessReport(result).includes('synthetic network failure'));
  }
});
