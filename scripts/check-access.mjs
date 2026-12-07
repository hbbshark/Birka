import { emitKeypressEvents } from 'node:readline';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { runAccessProbe, accessReport } from './access-probe.mjs';

const url = 'https://ynhqfpmlyfhujbhfaxcw.supabase.co';

// No dotenv, disk storage, shell command arguments or credential logging.
async function hidden(prompt) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Interactive terminal required');
  process.stdout.write(prompt);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    function finish() {
      process.stdin.off('keypress', onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
    }
    function onKey(text, key = {}) {
      if (key.ctrl && key.name === 'c') { finish(); reject(new Error('Cancelled')); }
      else if (key.name === 'return' || key.name === 'enter') { finish(); resolve(value); }
      else if (key.name === 'backspace') value = Array.from(value).slice(0, -1).join('');
      else if (text && !key.ctrl && !key.meta) value += text.replace(/[\x00-\x1f\x7f]/g, '');
    }
    process.stdin.on('keypress', onKey);
  });
}

async function main() {
  console.log('Birka: проверка доступа USER_A / USER_B / STAFF.');
  console.log('Нужны три существующих аккаунта: два гостя и отдельный сотрудник.');
  console.log('Будут созданы, изменены и удалены только учебные заявки этого запуска.');
  console.log('Также будет проверен запрет USER_B назначать себе staff. При FAIL роль проверяет владелец.');
  console.log('Ввод скрыт полностью: символы не появляются, это нормально. Пароли/ключи не сохраняются.');
  console.log('Схема/RLS не меняются. Скрипт НЕ регистрирует аккаунты и НЕ назначает роли.');
  const agreement = await hidden('Для запуска введи ПРОВЕРИТЬ и нажми Enter: ');
  if (agreement.trim() !== 'ПРОВЕРИТЬ') { console.log('Проверка не запущена.'); return; }
  const key = (await hidden('Publishable key (sb_publishable_…): ')).trim();
  if (!key.startsWith('sb_publishable_')) throw new Error('Publishable key required');
  const actors = {};
  for (const alias of ['USER_A', 'USER_B', 'STAFF']) {
    const email = (await hidden(`${alias}: email: `)).trim();
    const password = await hidden(`${alias}: пароль: `);
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.access_token || !data?.user?.id) {
      console.log(`${alias}: вход не выполнен (HTTP ${response.status}). Проверь данные и подтверждение почты. Отчёт не создан.`);
      process.exitCode = 1; return;
    }
    actors[alias] = { id: data.user.id, token: data.access_token };
    console.log(`${alias}: вход выполнен, данные скрыты.`);
  }
  const result = await runAccessProbe({ url, key, actors });
  const folder = new URL('../docs/security/', import.meta.url);
  await mkdir(folder, { recursive: true });
  const report = new URL(`live-${new Date().toISOString().replace(/[:.]/g, '-')}.md`, folder);
  await writeFile(report, accessReport(result), { encoding: 'utf8', flag: 'wx' });
  for (const row of result.records) console.log(`${row.passed ? 'PASS' : 'FAIL'}: ${row.name} (HTTP ${row.http})`);
  console.log(`Отчёт без секретов: ${fileURLToPath(report)}`);
  if (result.requiresRoleReset) console.log('Проверь роль USER_B в profiles: она должна быть guest.');
  console.log(result.passed ? 'Все выполненные проверки доступа прошли.' : 'Есть FAIL или проверка не завершена. Не считать защиту подтверждённой.');
  process.exitCode = result.passed ? 0 : 1;
}

main().catch(() => {
  if (process.stdin.isTTY) process.stdin.setRawMode(false);
  process.stdin.pause();
  console.log('Проверка не завершена. Подробности соединения и учётные данные скрыты. Проверь интернет, ввод и повтори запуск.');
  process.exitCode = 1;
});
