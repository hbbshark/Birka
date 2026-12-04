# Чистый предпросмотр · план до изменения

Запрос пользователя: убрать значок N и полосу прокрутки.
Файлы: next.config.ts, app/globals.css, DESIGN.md, DECISIONS.md.
План: отключить idle-индикатор штатным devIndicators:false; скрыть scrollbar
страницы через scrollbar-width и ::-webkit-scrollbar, не отключая overflow.
Проверка: TypeScript и браузер; iframe по-прежнему прокручивается, scrollbar
не занимает ширину; значка открытия Next.js DevTools нет. Коммит делает студент.

Результат: tsc успешен. Браузер подтвердил scrollbar-width:none, отсутствие
зарезервированной ширины, работающую прокрутку и отсутствие кнопки открытия
DevTools. Снимок /preview просмотрен, служебные элементы не видны.
