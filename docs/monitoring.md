# Как Birka обрабатывает ошибку загрузки заявок

12 декабря 2026 года в 18:14:32 МСК в Vercel Runtime Logs появилась запись уровня Error для страницы `/requests`.

```text
[Birka] /requests: Failed to load service requests
```

[Коммит c439ffa](https://github.com/hbbshark/Birka/commit/c439ffa6467158eb2bf1da8c917969bf0aae742a) · [Успешный прогон Tests #9](https://github.com/hbbshark/Birka/actions/runs/48989794779) · Preview `Bbd9xC7GGQXrt6jknva3qUcF39tA`

![Маршрут и сообщение в Vercel Runtime Logs](screens/kt4/monitoring-vercel-log-2026-12-12.jpg)

## Причина и воспроизведение

Для проверки в Preview включили `BIRKA_MONITORING_DRILL_ENABLED` и под учётной записью гостя открыли `/requests?monitor=read-error`. После проверки сессии [страница заявок](../app/requests/page.tsx) вызвала `simulateRequestsReadFailure` перед чтением списка. Это учебный сбой. Данные в Supabase не менялись.

Обработчик ошибки вызвал [reportRequestsLoadFailure](../lib/requests-monitoring.ts). Функция передаёт в `console.error` только фиксированный текст. В нём нет содержимого заявки, данных гостя или ключей. При обработанной ошибке страница может вернуть HTTP 200, поэтому в логах нужно искать маршрут и текст сообщения.

## Восстановление

Гость увидел «Не удалось загрузить заявки». Нажатие «Попробовать снова» открыло `/requests` без тестового параметра. На экране появился заголовок «Мои заявки».

![Экран гостя с кнопкой повторной загрузки](screens/kt4/monitoring-error-page-2026-12-12.jpg)

После проверки отключили `BIRKA_MONITORING_DRILL_ENABLED` в Preview.
[Повторная сборка c439ffa](https://vercel.com/birka2/birka/6friU5yq3M2ofEEsBJ2C4dS1ibiU) получила статус Ready.
В новой вкладке на домене `birka-git-main-birka2.vercel.app` по тому же пути
`/requests?monitor=read-error` открылся раздел «Мои заявки» без сообщения об ошибке.

В Production имитация отключена условием `VERCEL_ENV === "preview"`. Обычные ошибки чтения регистрируются в обоих окружениях.
