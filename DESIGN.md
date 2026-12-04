# Дизайн Birka

## Источник

[Макет Birka, главный экран](https://www.figma.com/design/xOO76BHpbUGZDWuBmhwS2R/Birka?node-id=1428-4058).
Frame 1428:4058, iPhone 16 - 105. Дата чтения: 4 декабря 2026 года.
Основной источник системы: [страница UI-kit](https://www.figma.com/design/xOO76BHpbUGZDWuBmhwS2R/Birka?node-id=860-678).
Дополнительно проверена структура всех шести страниц файла. Для реализации
использовать UI → «Актуальные» (1428:4057), UI-kit и согласованный сценарий;
старые UI test и исследовательские материалы не считать актуальными экранами.

Проверены все 31 переменная Basic и 36 переменных Semantic, их значения
и ссылки, а также 10 текстовых стилей. Снимок значений сохранён в
docs/figma-tokens.json. Коллекции Prototype описывают поведение прототипа,
а не визуальные токены: не переносить их в CSS автоматически.

Ниже — извлечённые значения для реализации. Сейчас app/globals.css ещё содержит
стартовые стили Next.js; перенос токенов и экранов — следующий этап.

## Токены для переноса в CSS / @theme

| Токен кода (план) | Значение | Переменная или стиль Figma |
| --- | --- | --- |
| color-canvas | #fcfcfc | colors/bg/background |
| color-ink | #24221f | colors/text/text_black |
| color-primary | #ff742e | colors/bg/button_orange |
| color-on-primary | #ffffff | colors/text/text_white |
| color-soft | #fff0e5 | colors/bg/soft |
| color-muted | #f6f4f2 | colors/orange_secondary; фон светлой кнопки |
| color-brown | #482c04 | colors/text/text_brown |
| font-sans | Golos Text | Семейство текста макета |
| text-heading | 40px / 0.9, 700 | H1_B40 |
| text-room | 68px / 1.28, 700 | Header_B68 |
| text-subtitle | 16px / 1, 600 | subtitle_SB16 |
| text-body | 14px / 1.2, 400 | Text_R14 |
| radius-control | 16px | numbers/round-s |
| radius-card | 20px | numbers/round-m; numbers/20 |
| radius-nav | 50px | numbers/round-l |
| spacing-page | 20px | numbers/padding-hor |
| spacing-column | 14px | numbers/gap-ver |
| spacing-row | 16px | numbers/gap-hor |
| shadow-nav | 0 0 5px rgba(0,0,0,0.1) | Эффект TapBar |

### Дополнения из UI-kit

Имена источников ниже сохраняют регистр и пробелы Figma. Имена в предыдущей
таблице — условные обозначения из первого чтения экрана; при сверке переменных
источник точного имени и ссылки — docs/figma-tokens.json.

| Токен кода (план) | Значение | Переменная Figma |
| --- | --- | --- |
| color-surface | #f6f4f2 | Colors/BG/surface → Colors/Orange_secondary |
| color-text-muted | #666b70 | Colors/Text/muted → Colors/Gray 3 |
| color-line | #f6f4f2 | Colors/BG/line_gray → Colors/Orange_secondary |
| color-primary-pressed | #e96220 | Colors/BG/primary_pressed → Colors/Orange pressed |
| color-muted-pressed | #e3e5e7 | Colors/BG/gray_pressed → Colors/Gray 2 |
| color-button-dark | #24221f | Colors/BG/button_black → Colors/Black |
| color-text-accent | #ff742e | Colors/Text/text_orange → Colors/Orange |
| color-line-accent | #ff742e | Colors/BG/line_orange → Colors/Orange |
| color-success | #235b45 | Colors/Text/success → Colors/Green |
| color-success-soft | #edf6ef | Colors/BG/successSoft → Colors/Green soft |
| color-danger | #a32e23 | Colors/Text/danger → Colors/Red |
| color-danger-soft | #fff0ed | Colors/BG/dangerSoft → Colors/Red soft |
| spacing-small | 5px | Numbers/Gap S → Numbers/5 |
| spacing-medium | 10px | Numbers/Gap M → Numbers/10 |
| spacing-section | 20px | Numbers/Gap ver 2 → Numbers/20 |
| spacing-control-y | 16px | Numbers/Padding ver → Numbers/16 |
| radius-small | 5px | Numbers/Round XS → Numbers/5 |
| stroke-thin | 1.5px | Numbers/Stroke 1,5 → Numbers/1,5 |
| stroke-regular | 2px | Numbers/Stroke 2 → Numbers/2 |
| control-min-height | 52px | Numbers/Button/min_height → Numbers/52 |
| button-text-width | 160px | Numbers/Button/text_width → Numbers/160 |
| button-disabled-opacity | 0.4 | Numbers/Button/disabled_opacity → Numbers/Opacity 40 (40%) |

353 и 169 px из Numbers/Width wide и Width tight — исходные ширины мобильного
макета, а не запрет адаптивности. Не фиксировать ими ширину всех экранов.
Opacity 40 хранится как число 40: для CSS opacity переводится в 0.4.

### Полная типографическая шкала UI-kit

Все стили — Golos Text, межбуквенный интервал 0.

| Стиль Figma | Размер | Вес | Высота строки |
| --- | --- | --- | --- |
| H1_B40 | 40px | 700 Bold | 90% |
| H2_B28 | 28px | 700 Bold | 100% |
| Header_B20 | 20px | 700 Bold | 100% |
| Header_B68 | 68px | 700 Bold | 128% |
| subtitle_SB16 | 16px | 600 SemiBold | 100% |
| subtitle_SB14 | 14px | 600 SemiBold | 128% |
| Text_R14 | 14px | 400 Regular | 120% |
| Text_B12 | 12px | 700 Bold | 130% |
| Title_services_M18 | 18px | 500 Medium | 130% |
| Descriptor | 12px | 400 Regular | 120% |

### Компоненты и состояния

| Источник UI-kit | ID | Проверенные варианты |
| --- | --- | --- |
| Button / Orange | 1428:3158 | 18: Default/Pressed/Disabled × None/Left/Right × Fill/Fixed |
| Button / White | 1428:3267 | 20: те же 18 с Solid и 2 без заливки (Fill=None, Default, Right) |
| Input | 1428:3399 | Default, Filled, Error, Disabled; Label, Value, Error message |
| User comment | 1428:3424 | Default, Filled, Error, Disabled; Label, Value, Hint, Show hint, Error message |
| Counter | 1428:3453 | Количество 0–6 |
| TapBar | 1428:3531 | Home, Services, Requests, Chat, Account |
| Status_services | 1428:3698 | В обработке, В процессе, Приостановлено, Исполнено, Отменен |
| Error / Service | 1428:3718 | 0, 1 или 2 действия |

Также найдены секции Icons, Illustration, Cards, Cards_services, Popovers,
Entrance, элементы оценки и выбора времени. Состав известен; детали конкретных
элементов следует дочитывать перед их реализацией, не выдумывать геометрию.
Инвентарь актуальных экранов включает 50 верхнеуровневых объектов, среди них
экраны и отдельные Sheet; это не 50 независимых функций для учебного объёма.

Основные значения сверены с коллекциями Basic/Semantic и стилями UI-kit.
Pressed/Disabled и Error уже предусмотрены исходником: использовать их варианты.
Новые значения и расхождения документировать здесь, затем менять CSS-токены.
Для не найденных hover/focus и дополнительных размеров согласовать дополнения
до использования; не выдавать придуманные состояния за исходные стили Figma.

## Правила

- Начать с мобильной версии; проверять 375, 768 и 1440 px. Широкие экраны
  проектируются на основе мобильного макета и явно отмечаются как адаптация.
- Использовать поток, flex/grid; абсолютное позиционирование допустимо
  для иллюстраций и наложений, но не всей страницы.
- Кнопки — button, переходы — ссылки. Иконкам без текста нужны доступные названия.
- Сохранить клавиатурный фокус. Нижнее меню не должно перекрывать контент.
- Иллюстрации и иконки брать из Figma, сохранять локально в public.
- Loading/empty/error/success задавать параметром URL; таблицу адресов вести
  в README. При ошибке и пустом результате давать понятное следующее действие.

## Запреты

1. Не добавлять hex/rgb-цвета, произвольные размеры текста, радиусы и тени
   в компоненты: использовать согласованные токены.
2. Не заменять иллюстрации макета эмодзи, случайными картинками или перерисовкой.
3. Не использовать div с onClick вместо семантической кнопки или ссылки.
4. Не менять классы оформления для обхода правил: сначала обновить DESIGN.md
   и/или токены, затем использовать их в компонентах.
5. Не использовать временные Figma URL в работающем приложении.
6. Не переносить часы, индикаторы связи и полосу жестов iPhone в веб-интерфейс
   как фиктивные элементы управления. Это оболочка устройства; отличие от
   Figma зафиксировано здесь. Нижняя навигация самого приложения сохраняется.
