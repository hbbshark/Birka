# Birka

Приложение для гостей отеля по собственным макетам Figma.
Сейчас установлена и локально запущена заготовка Next.js. Экраны Birka,
заявки, база, авторизация и ИИ пока не реализованы.

## Установка и запуск

Нужны Node.js 24 LTS или совместимая новая версия и npm.

```powershell
git clone https://github.com/hbbshark/Birka.git
cd Birka
npm.cmd ci
npm.cmd run dev
```

Открыть адрес Local из терминала, обычно http://localhost:3000.
В Windows использовать npm.cmd, чтобы обойти блокировку npm.ps1.
На других системах можно использовать npm. Сейчас база и ключи не нужны.

## Проверки

```powershell
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
```

Сценарные тесты пока не настроены; команд npm test и test:e2e в проекте нет.

## Структура

- app — страницы, layout и CSS; public — статические ресурсы.
- PRODUCT.md — пользователи, сценарий и границы продукта.
- CLAUDE.md — правила агента; AGENTS.md — инструкции Next.js.
- DESIGN.md — источник дизайна, план токенов, визуальные правила.
- DECISIONS.md — журнал реальных решений и проверок.
- docs/specs — спецификации и планы функций.
- docs/screens — снимки экранов для КТ-2.

[Исходный макет Figma](https://www.figma.com/design/xOO76BHpbUGZDWuBmhwS2R/Birka?node-id=1428-4058).
Таблица адресов состояний и снимки будут добавлены после реализации экранов.
