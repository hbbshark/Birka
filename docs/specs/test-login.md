# Локальный выбор тестового аккаунта

Пользователь попросил быстрый выбор существующих аккаунтов для записи видео.
Кнопки: Гость А, Гость Б, Сотрудник. Обычный Supabase password sign-in;
без назначения ролей, обхода Auth/RLS, новых пакетов или изменения схемы.
Секретные данные задаёт человек в игнорируемом .env.local, агент их не читает.
Доступ только при NODE_ENV=development, явном флаге и localhost Host.
Одинаковая проверка на сервере и при показе кнопок; production отклоняет action.
Файлы: lib/test-login-policy.ts, app/auth/test-actions.ts,
components/auth/test-login.tsx, app/login/page.tsx, .env.example.
Проверки: guard production/флага/host/alias, lint, test, build.
