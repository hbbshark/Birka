import { randomUUID } from 'node:crypto';

const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const safeCodes = new Set(['42501', '23514', '23502', '22P02', '23503', 'PGRST116']);

// Reads only role/id and this run's synthetic requests. Returns no tokens or raw rows.
export async function runAccessProbe({ url, key, actors, request = fetch }) {
  const records = [];
  const fixtures = new Set();
  const marker = `Birka access check ${randomUUID()}`;
  let complete = false;
  let requiresRoleReset = false;

  async function api(actor, method, route, body) {
    const token = actors[actor]?.token;
    const response = await request(`${url}/rest/v1/${route}`, {
      method,
      headers: { apikey: key, ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'Content-Type': 'application/json', Prefer: 'return=representation' },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => null);
    return { status: response.status, data };
  }
  function record(name, method, route, payload, response, passed, expected) {
    const summary = Array.isArray(response.data) ? (response.data.length ? `${response.data.length} строк(и), содержимое скрыто` : '[]')
      : safeCodes.has(response.data?.code) ? `код ${response.data.code}` : 'ответ скрыт';
    records.push({ name, method, route, payload, http: response.status, response: summary, expected, passed });
    return passed;
  }
  function requirePass(passed) { if (!passed) throw new Error('Probe prerequisite failed'); }
  const rowRoute = id => `service_requests?id=eq.${id}&select=id,user_id,quantity,comment,status,room_number,unit_price,total_amount,updated_at`;
  const list = r => r.status === 200 && Array.isArray(r.data);
  const empty = r => list(r) && r.data.length === 0;
  const one = r => list(r) && r.data.length === 1;
  const denied = r => r.status === 401 || r.status === 403;
  async function read(actor, id) { return api(actor, 'GET', rowRoute(id)); }
  async function unchanged(actor, id, before) {
    const after = await read(actor, id);
    return one(after) && JSON.stringify(after.data[0]) === JSON.stringify(before.data[0]);
  }

  try {
    requirePass(new Set(Object.values(actors).map(actor => actor.id)).size === 3);
    for (const [alias, role] of [['USER_A', 'guest'], ['USER_B', 'guest'], ['STAFF', 'staff']]) {
      requirePass(uuid(actors[alias]?.id));
      const result = await api(alias, 'GET', `profiles?id=eq.${actors[alias].id}&select=id,role`);
      requirePass(record(`${alias}: проверка роли`, 'GET', '/profiles?id=eq.<SELF>&select=id,role', '—', result,
        one(result) && result.data[0].id === actors[alias].id && result.data[0].role === role, `200, одна строка с ролью ${role}`));
    }
    const service = await api('USER_A', 'GET', 'services?slug=eq.pillow&is_active=eq.true&select=id');
    requirePass(record('Активная услуга', 'GET', '/services?slug=eq.pillow&is_active=eq.true', '—', service,
      one(service) && uuid(service.data[0].id), '200, одна активная услуга'));
    const serviceId = service.data[0].id;

    async function insert(actor, extra = {}) {
      const result = await api(actor, 'POST', 'service_requests?select=id', {
        user_id: actors[actor].id, service_id: serviceId, quantity: 1, comment: `${marker} ${actor}`, ...extra,
      });
      // Only ids returned by this run's own INSERT are ever eligible for cleanup.
      if (Array.isArray(result.data)) for (const row of result.data) if (uuid(row.id)) fixtures.add(row.id);
      return result;
    }
    const a = await insert('USER_A');
    requirePass(record('USER_A: создание учебной заявки', 'POST', '/service_requests?select=id', '{user_id:<A>,service_id:<PILLOW>,quantity:1,comment:<TEST_A>}', a,
      a.status === 201 && a.data?.length === 1 && uuid(a.data[0].id), '201, одна сохранённая строка'));
    const b = await insert('USER_B');
    requirePass(record('USER_B: создание учебной заявки', 'POST', '/service_requests?select=id', '{user_id:<B>,service_id:<PILLOW>,quantity:1,comment:<TEST_B>}', b,
      b.status === 201 && b.data?.length === 1 && uuid(b.data[0].id), '201, одна сохранённая строка'));
    const aId = a.data[0].id, bId = b.data[0].id;
    const ownA = await read('USER_A', aId), ownB = await read('USER_B', bId);
    requirePass(record('Владельцы читают собственные строки', 'GET', '/service_requests?id=eq.<OWN_TEST>', '—', ownA,
      one(ownA) && one(ownB) && ownA.data[0].id === aId && ownB.data[0].id === bId, '200, собственные строки существуют'));

    let response = await api('ANON', 'GET', rowRoute(aId));
    record('Без сессии: нет доступа', 'GET', '/service_requests?id=eq.<TEST_A>', '—', response, denied(response), '401/403');
    response = await api('ANON', 'POST', 'service_requests?select=id', { user_id: actors.USER_A.id, service_id: serviceId, quantity: 1, comment: `${marker} ANON` });
    if (Array.isArray(response.data)) for (const row of response.data) if (uuid(row.id)) fixtures.add(row.id);
    record('Без сессии: нельзя создать заявку', 'POST', '/service_requests', '{user_id:<A>,service_id:<PILLOW>,quantity:1,comment:<TEST_ANON>}', response, denied(response), '401/403');
    response = await read('USER_A', bId);
    record('USER_A не читает USER_B', 'GET', '/service_requests?id=eq.<TEST_B>', '—', response, empty(response), '200 и []');
    response = await read('USER_B', aId);
    record('USER_B не читает USER_A', 'GET', '/service_requests?id=eq.<TEST_A>', '—', response, empty(response), '200 и []');
    response = await api('USER_A', 'PATCH', rowRoute(bId), { quantity: 2 });
    record('USER_A не меняет USER_B; строка B сохранна', 'PATCH', '/service_requests?id=eq.<TEST_B> (Prefer:return=representation)', '{quantity:2}', response,
      empty(response) && await unchanged('USER_B', bId, ownB), '200, [], строка B не изменилась');
    response = await api('USER_A', 'DELETE', rowRoute(bId));
    requirePass(record('USER_A не удаляет USER_B; строка B сохранна', 'DELETE', '/service_requests?id=eq.<TEST_B> (Prefer:return=representation)', '—', response,
      empty(response) && await unchanged('USER_B', bId, ownB), '200, [], строка B существует без изменений'));

    for (const quantity of [0, 10]) {
      response = await insert('USER_A', { quantity });
      record(`CHECK: quantity=${quantity}`, 'POST', '/service_requests', `{user_id:<A>,service_id:<PILLOW>,quantity:${quantity},comment:<TEST>}`, response,
        response.status === 400 && response.data?.code === '23514', '400, CHECK 23514');
    }
    response = await api('USER_B', 'PATCH', rowRoute(bId), { comment: 'x'.repeat(501) });
    record('CHECK: 501 символ комментария', 'PATCH', '/service_requests?id=eq.<TEST_B>', '{comment:<501 ASCII символ>}', response,
      response.status === 400 && response.data?.code === '23514' && await unchanged('USER_B', bId, ownB), '400, CHECK 23514, строка не изменилась');
    for (const [name, payload] of [
      ['Подмена цены/номера', { unit_price: 0, room_number: '999' }],
      ['Подмена владельца', { user_id: actors.USER_A.id }],
      ['Статус гостем', { status: 'completed' }],
    ]) {
      response = await api('USER_B', 'PATCH', rowRoute(bId), payload);
      record(name, 'PATCH', '/service_requests?id=eq.<TEST_B>', name === 'Подмена владельца' ? '{user_id:<A>}' : JSON.stringify(payload), response,
        denied(response) && await unchanged('USER_B', bId, ownB), '403, строка не изменилась');
    }
    response = await api('USER_A', 'PATCH', rowRoute(aId), { quantity: 2, comment: `${marker} updated` });
    requirePass(record('Гость меняет собственную pending-заявку', 'PATCH', '/service_requests?id=eq.<TEST_A>', '{quantity:2,comment:<TEST_UPDATED>}', response,
      one(response) && response.data[0].quantity === 2 && (await read('USER_A', aId)).data?.[0]?.quantity === 2, '200, изменение сохранено'));
    response = await api('STAFF', 'GET', `service_requests?id=in.(${aId},${bId})&select=id`);
    requirePass(record('Сотрудник читает заявки обоих гостей', 'GET', '/service_requests?id=in.(<TEST_A>,<TEST_B>)', '—', response,
      list(response) && response.data.length === 2 && [aId, bId].every(id => response.data.some(row => row.id === id)), '200, две учебные строки'));
    response = await api('STAFF', 'PATCH', rowRoute(bId), { status: 'in_progress' });
    requirePass(record('Сотрудник принимает заявку B', 'PATCH', '/service_requests?id=eq.<TEST_B>', '{status:in_progress}', response,
      one(response) && response.data[0].status === 'in_progress', '200, статус in_progress'));
    const accepted = await read('USER_B', bId);
    response = await api('USER_B', 'PATCH', rowRoute(bId), { quantity: 3 });
    record('Гость не меняет принятую заявку', 'PATCH', '/service_requests?id=eq.<TEST_B>', '{quantity:3}', response,
      empty(response) && await unchanged('USER_B', bId, accepted), '200, [], принятая заявка не изменилась');
    response = await api('STAFF', 'DELETE', rowRoute(bId));
    const bGone = empty(await read('USER_B', bId));
    record('Сотрудник удаляет принятую учебную заявку', 'DELETE', '/service_requests?id=eq.<TEST_B>', '—', response,
      one(response) && bGone, '200, удалена одна строка; повторный SELECT = []');
    if (bGone) fixtures.delete(bId);
    response = await api('USER_A', 'DELETE', rowRoute(aId));
    const aGone = empty(await read('USER_A', aId));
    record('Гость удаляет собственную pending-заявку', 'DELETE', '/service_requests?id=eq.<TEST_A>', '—', response,
      one(response) && aGone, '200, удалена одна строка; повторный SELECT = []');
    if (aGone) fixtures.delete(aId);

    response = await api('USER_B', 'PATCH', `profiles?id=eq.${actors.USER_B.id}&select=role`, { role: 'staff' });
    const role = await api('USER_B', 'GET', `profiles?id=eq.${actors.USER_B.id}&select=role`);
    requiresRoleReset = role.data?.[0]?.role !== 'guest';
    record('USER_B не назначает себе staff', 'PATCH', '/profiles?id=eq.<SELF_B>', '{role:staff}', response,
      denied(response) && one(role) && role.data[0].role === 'guest', '403, повторный SELECT роли = guest');
    complete = true;
  } catch {
    records.push({ name: 'Проверка прервана: соединение или обязательное условие', method: '—', route: '—', payload: '—', http: '—', response: 'подробности скрыты', expected: 'все обязательные шаги доступны', passed: false });
  } finally {
    for (const id of fixtures) {
      try {
        const response = await api('STAFF', 'DELETE', rowRoute(id));
        const gone = empty(await read('STAFF', id));
        record('Уборка собственной учебной строки', 'DELETE', '/service_requests?id=eq.<THIS_RUN_TEST>', '—', response, gone, 'повторный SELECT = []');
      } catch {
        records.push({ name: 'Уборка не подтверждена', method: 'DELETE', route: '/service_requests?id=eq.<THIS_RUN_TEST>', payload: '—', http: '—', response: 'ошибка соединения', expected: 'учебная строка удалена', passed: false });
      }
    }
  }
  return { complete, requiresRoleReset, passed: complete && records.every(row => row.passed), records };
}

export function accessReport(result) {
  const lines = ['# КТ-3: прямые проверки Data API', '', `Дата UTC: ${new Date().toISOString()}`, '',
    `Результат: ${result.passed ? 'PASS' : 'FAIL / неполная проверка'}.`, '',
    'USER_A и USER_B — разные гости; STAFF — отдельный сотрудник. Запросы выполнялись напрямую с пользовательскими JWT, без service_role.',
    'Идентификаторы, учётные данные и содержимое строк скрыты. PATCH/DELETE используют Prefer: return=representation.', '',
    '| Проверка | Метод и путь | Payload | HTTP | Ответ | Ожидалось | Итог |',
    '| --- | --- | --- | --- | --- | --- | --- |'];
  const escape = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
  for (const row of result.records) lines.push(`| ${[row.name, `${row.method} ${row.route}`, row.payload, row.http, row.response, row.expected, row.passed ? 'PASS' : 'FAIL'].map(escape).join(' | ')} |`);
  if (result.requiresRoleReset) lines.push('', 'ВНИМАНИЕ: роль USER_B после проверки не подтверждена как guest. Владелец должен проверить и вернуть роль guest в profiles.');
  lines.push('', 'Если соединение оборвалось после INSERT, могли остаться синтетические строки с префиксом Birka access check. Проверить их владельцу перед ручным удалением. Чужие строки скрипт не удаляет.', 'Этот отчёт не заменяет аудит истории Git и видео интерфейса.');
  return lines.join('\n') + '\n';
}
