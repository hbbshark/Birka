# Автоматический мокап на компьютере

Запрос: на основном адресе приложения, в том числе на Vercel, компьютер видит
интерактивный iPhone; настоящий телефон открывает мобильное приложение напрямую.

План:
- Переиспользовать существующие PhoneScreen, preview.module.css, системные
  иконки и корпус без нового дизайна/активов/пакетов. Вынести композицию в PhoneMockup.
- GET основного HTML-документа с desktop userAgent внутренне rewrite на /preview.
  Только Sec-Fetch-Dest=document; iframe, RSC, Server Actions и /auth не переписываются.
  Это предотвращает рекурсию мокапов, не ломает вход и перехват шторок.
- Передать исходный локальный путь + query в iframe. /preview остаётся ручным
  предпросмотром; недопустимый/внешний/рекурсивный screen заменяется корнем.
- Внешний адрес остаётся исходным. Внутри телефон использует прежние мобильные
  маршруты/авторизацию. Не добавлять guest/staff-данные в оболочку; доступ по-прежнему
  проверяется proxy и серверными страницами внутри iframe.
- Файлы: lib/desktop-preview.ts, proxy.ts, app/preview/{page,phone-mockup,phone-screen}.tsx,
  документация и тесты. Схема, секреты, зависимости и роль не меняются.

Проверки: unit для mobile/tablet/desktop/iframe/POST/RSC/auth и локальных путей;
lint/tsc/изолированная production-сборка. Chromium с synthetic provider:
desktop root/login/deep query → один мокап; guest login/сервисы/шторка/receipt;
staff dashboard; мобильные iPhone/Safari UA portrait/landscape → без мокапа;
ручной /preview работает; вложенных iframe нет; короткое desktop-окно помещает корпус.
База и Vercel не меняются агентом. Коммит и push выполняет пользователь.

Результат: реализовано без изменения CSS/активов мокапа и без новых зависимостей.
Lint/tsc, 35 Node-тестов и изолированная production-сборка прошли.
Chromium с synthetic provider проверил desktop/один iframe/вход/главную/админа,
шторку с фоном и затемнением, receipt и deep link/reload, query архива, ручной
preview и короткое окно640×480; iPhone/Safari UA390×844 и844×390 без мокапа.
Это эмуляция Safari UA в Chromium, не физический Safari. Vercel не менялся агентом.
