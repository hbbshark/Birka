import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const executable = process.argv[2] ? path.resolve(process.argv[2]) : 'gitleaks';
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'birka-secret-audit-'));
const config = path.join(root, '.gitleaks.toml');
const out = path.join(root, 'docs/security');
const env = { ...process.env };
// Explicit config and no inherited inline TOML/ignores/baseline for this audit.
delete env.GITLEAKS_CONFIG;
delete env.GITLEAKS_CONFIG_TOML;
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, env, windowsHide: true,
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options });
  if (result.error || result.signal || result.status === null) throw new Error('Audit process failed');
  return result;
}
function git(args) {
  const result = run('git', args);
  if (result.status !== 0) throw new Error('Git metadata unavailable');
  return result.stdout.trim();
}
const common = ['--config', config, '--redact=100', '--no-banner', '--no-color',
  '--ignore-gitleaks-allow', '--gitleaks-ignore-path', scratch, '--report-format', 'json'];
function findings(filename) {
  if (!fs.existsSync(filename)) throw new Error('Scanner report missing');
  const value = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (!Array.isArray(value)) throw new Error('Invalid scanner report');
  return value;
}
function scan(args, name) {
  const file = path.join(scratch, `${name}.json`);
  const result = run(executable, [...args, ...common, '--report-path', file]);
  if (![0, 1].includes(result.status)) throw new Error('Scanner execution failed');
  const entries = findings(file);
  if ((result.status === 0) !== (entries.length === 0)) throw new Error('Inconsistent scanner status');
  // Never publish Match, Secret, commit messages, author names/emails or raw logs.
  return { exitCode: result.status, findings: entries.map(entry => ({
    rule: String(entry.RuleID), file: String(entry.File).replaceAll('\\', '/'),
    line: entry.StartLine, endLine: entry.EndLine, commit: entry.Commit || null,
    secret: 'REDACTED', match: 'REDACTED',
  })) };
}

try {
  const version = run(executable, ['version']);
  if (version.status !== 0) throw new Error('Scanner unavailable');
  const scannerVersion = version.stdout.trim();

  // A deliberately non-working synthetic key verifies detection AND redaction.
  const synthetic = ['sb', 'secret', 'x'.repeat(32)].join('_');
  const selfFile = path.join(scratch, 'self-test.json');
  const self = run(executable, ['stdin', ...common, '--report-path', selfFile], { input: synthetic + '\n' });
  const selfText = fs.existsSync(selfFile) ? fs.readFileSync(selfFile, 'utf8') : '';
  if (self.status !== 1 || !findings(selfFile).some(item => item.RuleID === 'birka-supabase-secret')
    || self.stdout.includes(synthetic) || self.stderr.includes(synthetic) || selfText.includes(synthetic)) {
    throw new Error('Scanner self-test/redaction failed');
  }

  const head = git(['rev-parse', 'HEAD']);
  const commitCount = Number(git(['rev-list', '--all', '--count']));
  const shallow = git(['rev-parse', '--is-shallow-repository']) === 'true';
  const listed = run('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  if (listed.status !== 0) throw new Error('Candidate listing failed');
  const candidates = [...new Set(listed.stdout.split('\0').filter(Boolean))];
  const blockedEnv = candidates.filter(file => path.basename(file).startsWith('.env') && path.basename(file) !== '.env.example');
  const snapshot = path.join(scratch, 'candidates');
  fs.mkdirSync(snapshot);
  const skippedLinks = [];
  const copied = [];
  for (const file of candidates) {
    if (blockedEnv.includes(file)) continue;
    const source = path.resolve(root, file);
    if (!source.startsWith(root + path.sep)) throw new Error('Path escaped project');
    if (!fs.existsSync(source)) continue; // deletion in working tree
    const stat = fs.lstatSync(source);
    if (stat.isSymbolicLink() || !stat.isFile()) { skippedLinks.push(file); continue; }
    const destination = path.join(snapshot, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
    copied.push(file);
  }
  const history = scan(['git', root, '--log-opts=--all --full-history'], 'history');
  const working = scan(['dir', snapshot], 'candidates');
  for (const item of working.findings) {
    if (path.isAbsolute(item.file)) item.file = path.relative(snapshot, item.file).replaceAll('\\', '/');
  }
  const ignore = run('git', ['check-ignore', '--quiet', '.env.local']).status === 0;
  const passed = !history.findings.length && !working.findings.length && !blockedEnv.length && !skippedLinks.length && !shallow && ignore;
  const date = new Date().toISOString();
  const binarySHA256 = fs.existsSync(executable) ? createHash('sha256').update(fs.readFileSync(executable)).digest('hex') : null;
  const metadata = { scanner: `Gitleaks ${scannerVersion}`, binarySHA256, timestampUTC: date, head, commitCount, shallow,
    redactionSelfTest: 'PASS', ignoredLocalEnv: ignore, blockedEnvFiles: blockedEnv,
    skippedLinks, candidateFileCount: copied.length };
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'secrets-history.json'), JSON.stringify({ ...metadata, scope: 'git --all --full-history', ...history }, null, 2) + '\n');
  fs.writeFileSync(path.join(out, 'secrets-candidates.json'), JSON.stringify({ ...metadata, scope: 'current git candidate files, excluding ignored files and real env', ...working }, null, 2) + '\n');
  const lines = ['# КТ-3: аудит секретов Git', '', `Дата UTC: ${date}`, '',
    `Сканер: Gitleaks ${scannerVersion}. Результат: **${passed ? 'PASS — совпадений правил не найдено' : 'REVIEW REQUIRED — нужна проверка находок/покрытия'}**.`, '',
    `SHA256 исполняемого файла: ${binarySHA256 || 'не определён (команда из PATH)'}. Происхождение проверенной переносной версии — [gitleaks-tool.md](gitleaks-tool.md).`, '',
    `HEAD: ${head}. Доступных коммитов по всем локальным refs: ${commitCount}. Shallow: ${shallow}.`,
    `Файлов текущего состояния: ${copied.length}. Код завершения истории: ${history.exitCode}; текущих файлов: ${working.exitCode}.`, '',
    'Конфигурация .gitleaks.toml расширяет стандартные правила явными правилами Supabase secret и JWT. Baseline и пользовательские исключения не применялись; inline gitleaks:allow игнорируется.',
    'Самопроверка искусственного недействующего ключа: обнаружение PASS; отсутствие значения в stdout/stderr/JSON PASS.',
    `Метаданные: .env.local игнорируется Git: ${ignore}; реальных env среди кандидатов: ${blockedEnv.length}; пропущенных ссылок: ${skippedLinks.length}.`, '',
    'История проверена через git --all --full-history, включая добавленные/удалённые значения в доступных коммитах. Текущие файлы копировались по git ls-files --cached --others --exclude-standard; зависимости, .next, локальное состояние Supabase и .env.local не копировались/не открывались.', '',
    '```powershell', 'node scripts/audit-secrets.mjs "ПУТЬ_К_GITLEAKS_EXE"', '```', '',
    'Внутренние команды: gitleaks git <repo> --log-opts="--all --full-history" и gitleaks dir <candidate-snapshot>; обе с --config .gitleaks.toml --redact=100 --ignore-gitleaks-allow --report-format json.', '',
    'Очищенные отчёты: [история](secrets-history.json), [текущие файлы](secrets-candidates.json). Secret/Match и авторы удалены из публикуемых данных.', '',
    '## Находки', ''];
  for (const [label, result] of [['История', history], ['Текущие файлы', working]]) {
    lines.push(`${label}: ${result.findings.length}.`);
    for (const item of result.findings) lines.push(`- ${item.rule}: ${item.file}, строка ${item.line}, commit ${item.commit || 'не закоммичено'}; значение REDACTED.`);
  }
  if (blockedEnv.length) lines.push('', 'Реальный env присутствует среди кандидатов Git. Не коммитить; значения агент не открывал. Уточнить историю и необходимость ротации.');
  lines.push('', '## Границы проверки', '',
    'Проверены доступные локальные refs и текущий набор файлов, а не неизвестные серверные refs, удалённые недоступные ветки, reflog или неотслеживаемые игнорируемые файлы. Секреты в изображениях/прочих бинарных данных не распознаются как текст; OCR не выполнялся.',
    'Отсутствие срабатываний означает отсутствие совпадений используемых правил, а не гарантию отсутствия любых паролей. Значения .env.local не читались и не включались в отчёт.',
    'Сканирование не заменяет тесты RLS и проверку настроек сервиса. Новые коммиты/изменения требуют повторного запуска. Если найден реальный ключ — сначала перевыпускает владелец, затем отдельно согласуется работа с историей.');
  fs.writeFileSync(path.join(out, 'secrets-audit.md'), lines.join('\n') + '\n');
  console.log(`Gitleaks ${scannerVersion}; self-test/redaction PASS; commits ${commitCount}; files ${copied.length}.`);
  console.log(`History findings: ${history.findings.length}; candidate findings: ${working.findings.length}; env ignored: ${ignore}.`);
  console.log('Safe report: docs/security/secrets-audit.md');
  process.exitCode = passed ? 0 : 1;
} catch {
  console.error('Audit failed or incomplete; no raw scanner output/secrets printed. Do not treat as PASS.');
  process.exitCode = 2;
}
