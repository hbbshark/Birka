import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, account: "guest" | "guest-b" | "staff") {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(`${account}@example.invalid`);
  await page.getByLabel("Пароль", { exact: true }).fill("Synthetic-password-123");
  await page.getByRole("button", { name: "Войти", exact: true }).tap();
  await expect(page).toHaveURL(account === "staff" ? /\/admin$/ : /:3103\/$/);
}

test.beforeEach(async ({ request }) => {
  await request.get("http://127.0.0.1:55433/qa/reset");
});

test("regular login hides demo accounts when demo access is disabled", async ({page}) => {
  await page.goto("/login/test");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Email", {exact:true})).toBeVisible();
  await expect(page.getByRole("link", {name:"Тестовый вход"})).toHaveCount(0);
  await expect(page.getByRole("button", {name:"Гость А"})).toHaveCount(0);
  await page.getByRole("link",{name:"Нет аккаунта? Зарегистрируйтесь"}).tap();
  await expect(page.getByRole("heading",{name:"Регистрация"})).toBeVisible();
  await expect(page.getByLabel("Имя",{exact:true})).toBeVisible();
  await expect(page.getByText("Создайте аккаунт гостя Birka.")).toHaveCount(0);
});

test("first stay survives manual 404 and activates once",async({page,request})=>{
  await request.get("http://127.0.0.1:55433/qa/first-stay");
  await page.setViewportSize({width:393,height:852});
  await login(page,"guest");
  await expect(page.locator(".found-stay")).toContainText("684219");
  await expect(page.locator(".found-stay")).toBeVisible();
  await page.evaluate(()=>document.documentElement.dataset.preview="iphone");
  await page.screenshot({path:test.info().outputPath("found.png")});
  await page.getByText("Добавить вручную").tap();
  await expect(page.getByText("404",{exact:true})).toBeVisible();
  await page.goBack();
  await expect(page.locator(".found-stay")).toContainText("684219");
  await expect(page.locator(".found-stay")).toBeVisible();
  await page.getByRole("button",{name:"Продолжить"}).tap();
  await expect(page.locator(".home-page .room-number")).toBeVisible();
  await expect(page.locator(".first-stay")).toHaveCount(0);
  await expect(page.locator(".home-page .stay-card")).toHaveCSS("background-color","rgb(255, 116, 46)");
  await page.reload();
  await expect(page.locator(".home-page .room-number")).toHaveText("312");
  await expect(page.locator(".first-stay")).toHaveCount(0);
  const greeting = page.locator(".welcome");
  await expect(greeting).toContainText("Добро пожаловать,");
  await expect(greeting).toHaveCSS("font-size","40px");
  await page.getByRole("link",{name:"Профиль",exact:true}).tap();
  await expect(page.getByRole("heading",{name:"Личный кабинет"})).toBeVisible();
  await page.getByRole("link",{name:"Главная",exact:true}).tap({timeout:5000});
  await expect(greeting).toBeVisible();
  await expect(page.getByRole("link",{name:"Главная",exact:true})).toHaveAttribute("aria-current","page");
  await expect(greeting).toHaveCSS("font-size","28px");
  await expect(greeting).toContainText("Добро пожаловать,");
  await page.getByRole("link",{name:"Профиль",exact:true}).tap();
  await expect(page.getByRole("heading",{name:"Личный кабинет"})).toBeVisible();
  await page.getByRole("button",{name:"Выйти из аккаунта"}).tap();
  await expect(page).toHaveURL(/\/login$/);
  await login(page,"guest");
  await expect(greeting).not.toContainText("Добро пожаловать");
  await expect(greeting).toHaveCSS("font-size","40px");
});

test("returning guest greeting follows the device clock", async ({page}) => {
  await login(page, "guest");
  const heading = page.locator(".welcome");
  await expect(heading).toContainText("Гость А");
  for (const [hour, phrase] of [[0,"Доброй ночи"],[6,"Доброе утро"],[12,"Добрый день"],[18,"Добрый вечер"]] as const) {
    const time = await page.evaluate(h => new Date().setHours(h,0,0,0),hour);
    await page.clock.setFixedTime(time);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(heading).toContainText(phrase + ",");
  }
});

test("chat starts empty, staff opens a request and receives the guest reply",async({page,browser})=>{
  await login(page,"guest");
  await page.goto("/services/pillow");
  await page.getByText("Отправить заявку",{exact:true}).tap();
  await expect(page.getByText("Заявка отправлена")).toBeVisible();
  await page.goto("/chat");
  await expect(page.locator(".greeting")).toBeVisible();
  await expect(page.locator(".bubble")).toHaveCount(0);
  await page.screenshot({path:test.info().outputPath("guest.png")});
  const context=await browser.newContext({...test.info().project.use,deviceScaleFactor:1});
  try {
    const staff=await context.newPage();
    await login(staff,"staff");
    await staff.locator(".intake-accept").tap();
    await staff.getByText("К заявкам").tap();
    await staff.getByText("Чат по заявке").tap();
    await expect(staff.locator(".chat-order")).toContainText("Дополнительная подушка");
    await expect(staff.locator(".bubble")).toHaveCount(0);
    await staff.getByRole("textbox").fill("Принести сейчас?");
    await staff.getByRole("button",{name:"Отправить"}).tap();
    await expect(page.locator(".bubble")).toContainText("Дополнительная подушка");
    await page.getByRole("textbox").fill("Да, спасибо");
    await page.getByRole("button",{name:"Отправить"}).tap();
    await expect(staff.locator(".incoming")).toContainText("Да, спасибо");
    await staff.screenshot({path:test.info().outputPath("staff.png")});
    await expect(page.locator(".composer select")).toHaveCount(0);
    await expect(page.locator(".bubble strong").first()).toHaveText("Дополнительная подушка");
    await page.getByRole("textbox").fill("Вопрос в поддержку");
    await staff.goto("/admin?tab=active");
    await staff.getByRole("button",{name:"Выполнено"}).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(0);
    await page.getByRole("button",{name:"Отправить"}).tap();
    const general=page.locator(".bubble").last();
    await expect(general).toContainText("Вопрос в поддержку");
    await expect(general.locator("strong")).toHaveCount(0);
  }finally{await context.close();}
});

test("AC-1–5: order persists, belongs to its guest, moves through work and archive", async ({ browser, page }) => {
  await login(page, "guest");
  await page.goto("/services/pillow");
  // BUG-001: check both the initial minimum and the return to it.
  const quantity = page.getByRole("status", { name: "Выбранное количество", exact: true });
  const decrement = page.getByRole("button", { name: "Уменьшить количество", exact: true });
  const increment = page.getByRole("button", { name: "Увеличить количество", exact: true });
  await expect(quantity).toHaveText("1");
  await expect(decrement).toBeDisabled();
  await increment.tap();
  await expect(quantity).toHaveText("2");
  await decrement.tap();
  await expect(quantity).toHaveText("1");
  await expect(decrement).toBeDisabled();
  await increment.tap();
  await page.getByLabel("Комментарий", { exact: true }).fill("Оставьте у двери");
  await page.getByRole("button", { name: "Отправить заявку", exact: true }).tap();
  await expect(page.getByRole("heading", { name: "Заявка отправлена", exact: true })).toBeVisible();
  await expect(page.locator(".success-quote-card")).toContainText("200");
  await page.getByRole("link", { name: "Посмотреть статус", exact: true }).tap();
  await expect(page).toHaveURL(/\/requests\/[a-f0-9-]+$/);
  await page.reload();
  await expect(page.locator(".request-details")).toContainText("200");
  await expect(page.locator(".guest-request-head img")).toBeVisible();
  await page.locator(".guest-request-head img").evaluate(img => (img as HTMLImageElement).decode());
  await page.screenshot({path:test.info().outputPath("details.png")});
  await expect(page.locator(".request-status")).toHaveText("В обработке");
  await page.getByLabel("Назад").tap();
  await expect(page.locator(".request-card")).toContainText("2 шт.");
  await page.screenshot({path:test.info().outputPath("list.png")});
  await page.locator(".request-open").tap();
  await expect(page.locator(".request-comment")).toHaveText("Оставьте у двери");

  const otherContext = await browser.newContext({ ...test.info().project.use });
  const staffContext = await browser.newContext({ ...test.info().project.use });
  try {
    const other = await otherContext.newPage();
    await login(other, "guest-b"); await other.goto("/requests");
    await expect(other.locator(".request-card")).toHaveCount(0);
    await other.goto(page.url());
    await expect(other.locator(".request-details")).toHaveCount(0);
    await expect(other.getByText("Оставьте у двери")).toHaveCount(0);
    const staff = await staffContext.newPage(); await login(staff, "staff");
    await expect(staff.locator(".intake-card")).toHaveCount(1);
    await staff.getByRole("button", { name: "Взять в работу", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(0);
    await staff.getByRole("link", { name: "К заявкам", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(1);
    await page.reload(); await expect(page.locator(".request-status")).toHaveText("В работе");
    await expect(page.getByText("Изменить детали")).toHaveCount(0);
    await staff.getByRole("button",{name:"Приостановить"}).tap();
    await expect(staff.getByText("Приостановлено")).toBeVisible();
    await page.reload(); await expect(page.locator(".request-status")).toHaveText("Приостановлено");
    await staff.getByRole("button",{name:"Возобновить"}).tap();
    await expect(staff.getByText("В процессе")).toBeVisible();
    await staff.getByRole("button", { name: "Выполнено", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(0);
    await page.goto("/requests"); await expect(page.locator(".request-card")).toHaveCount(0);
    await page.getByRole("link", { name: "Завершённые", exact: true }).tap();
    await expect(page).toHaveURL(/\/requests\?tab=completed$/);
    await page.reload(); await expect(page.locator(".request-status")).toHaveText("Исполнено");
    await page.locator(".request-open").tap(); await expect(page.locator(".request-details")).toContainText("200");

    await page.goto("/services/pillow");
    await page.getByRole("button", { name: "Отправить заявку", exact: true }).tap();
    await expect(page.getByRole("heading", { name: "Заявка отправлена", exact: true })).toBeVisible();
    await staff.goto("/admin");
    await staff.getByRole("button", { name: "Взять в работу", exact: true }).tap();
    await staff.getByRole("link", { name: "К заявкам", exact: true }).tap();
    await staff.getByRole("button", { name: "Отменить", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(0);
    await page.goto("/requests?tab=completed");
    await expect(page.locator(".request-card")).toHaveCount(2);
    await expect(page.locator(".request-status").filter({ hasText: "Отменен" })).toHaveCount(1);
    await page.goto("/"); await expect(page.locator(".stay-total")).toContainText("200");
  } finally { await otherContext.close(); await staffContext.close(); }
});

test("edit replaces one persisted amount, delete keeps other orders", async ({ page }) => {
  await login(page, "guest");
  for (let i = 0; i < 2; i++) {
    await page.goto("/services/pillow");
    await page.getByRole("button", { name: "Отправить заявку" }).tap();
    await page.getByText("Посмотреть статус").tap();
    await expect(page.locator(".request-comment")).toHaveText("Без комментария");
  }
  const url = page.url();
  await page.getByText("Изменить детали").tap();
  await page.getByLabel("Увеличить количество").tap();
  await page.getByText("Сохранить изменения").tap();
  await expect(page.locator(".request-details")).toContainText("200");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByText("Изменить детали").tap();
  await expect(page.locator(".quantity-value")).toHaveText("2");
  await page.getByText("Сохранить изменения").tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/");
  await expect(page.locator(".stay-total")).toContainText("300");
  await page.goto(url);
  page.once("dialog", dialog => dialog.accept());
  await page.getByText("Удалить заявку").tap();
  await expect(page.locator(".request-card")).toHaveCount(1);
  await page.goto("/");
  await expect(page.locator(".stay-total")).toContainText("100");
});

test("bookings, room entry and all seven inspection steps", async ({page}) => {
  await login(page,"guest");
  await page.getByText("Мои бронирования").tap();
  await page.getByLabel("Добавить бронирование").tap();
  await page.getByLabel("Номер бронирования").fill("1002");
  await page.getByText("Найти бронирование").tap();
  await page.getByLabel("Управление бронированием Москва").tap();
  await page.getByText("Сделать активным").tap();
  await expect(page.locator(".room-number")).toHaveText("206");
  await expect(page.locator(".floor-tag")).toHaveText("2 этаж");
  await page.getByText("Открыть дверь").tap();
  await page.getByText("Показать код").tap();
  await expect(page.locator(".door-code").getByRole("alert")).toHaveCount(0);
  const digits = page.locator(".door-digits");
  await expect(digits).toHaveText(/^\d{4}$/);
  const originalCode = await digits.textContent();
  await digits.locator("span").first().tap();
  await page.getByText("Осмотреть номер").tap();
  await expect(page.locator(".moods button")).toHaveCount(3);
  const note = page.getByLabel("Комментарий");
  await expect(note).toHaveCount(0);
  await expect(page.getByText("Дальше")).toBeDisabled();
  for (const mood of ["Плохо", "Нормально"]) {
    await page.getByLabel(mood).tap();
    await expect(page.getByLabel(mood).locator("span")).toHaveCSS("background-color","rgb(255, 116, 46)");
    await expect(note).toBeVisible();
  }
  await note.fill("Тест");
  await expect(page.getByLabel("Сделать фото")).toHaveAttribute("capture", "environment");
  await page.locator(".inspection-photos img").evaluateAll(nodes => Promise.all(nodes.map(img => (img as HTMLImageElement).decode())));
  await page.screenshot({path:test.info().outputPath("inspection.png")});
  await page.locator('input[type=file]').first().setInputFiles(["public/birka/brand-icon.png","public/birka/brand-icon.png"]);
  await page.getByLabel("Удалить фото 2").tap();
  await page.getByLabel("Отлично").tap();
  await expect(page.getByLabel("Отлично").locator("span")).toHaveCSS("background-color","rgb(255, 116, 46)");
  await expect(note).toHaveCount(0);
  await expect(page.locator(".inspection-photos")).toHaveCount(0);
  await page.screenshot({path:test.info().outputPath("positive.png")});
  await page.getByLabel("Нормально").tap();
  await expect(note).toHaveValue("Тест");
  await expect(page.getByLabel("Удалить фото 1")).toBeVisible();
  for(let i=1;i<=6;i++){
    await page.getByText("Дальше").tap();
    await expect(page.locator(".inspect-step b")).toHaveText("0"+(i+1));
    await page.getByLabel("Нормально").tap();
    if (i === 1) {
      await note.fill("Скрытый черновик");
      await page.getByLabel("Выбрать фото").setInputFiles("public/birka/brand-icon.png");
      await expect(page.getByLabel("Удалить фото 1")).toBeVisible();
      await page.getByLabel("Отлично").tap();
    }
  }
  await page.getByText("Завершить осмотр").tap();
  await page.getByText("К отдыху").tap();
  await page.getByText("Открыть дверь").tap();
  await expect(page.locator(".door-code").getByRole("alert")).toContainText("Замок не найден");
  await expect(digits).toHaveText(originalCode!);
  await digits.locator("span").last().tap();
  await expect(page.getByText("К услугам отеля")).toBeVisible();
  await page.locator(".room-welcome img").evaluate(async node => { await (node as HTMLImageElement).decode(); });
  await page.screenshot({path:test.info().outputPath("welcome.png"), animations:"disabled"});
  await page.goto("/bookings");
  await page.getByLabel("Управление бронированием Санкт-Петербург").tap();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button",{name:"Удалить бронирование"}).tap();
  await expect(page.locator(".booking-row")).toHaveCount(1);
});

test("door demo cancels a short press, retries and opens on hold", async ({page}) => {
  await login(page,"guest");
  await page.getByText("Открыть дверь").tap();
  const sensor = page.locator(".door-sensor");
  await expect(sensor).toBeVisible();
  await page.screenshot({path:test.info().outputPath("scan.png")});
  await sensor.tap();
  await expect(page.locator(".door-code").getByRole("alert")).toContainText("Замок не найден");
  await page.screenshot({path:test.info().outputPath("code.png")});
  await expect(page.getByText("Обратиться в поддержку")).toHaveAttribute("href", "/chat");
  await page.getByRole("button", {name:"Назад"}).tap();
  await expect(sensor).toBeVisible();
  await sensor.click({delay:1650});
  await expect(page.getByText("Добро пожаловать в номер")).toBeVisible();
});

test("all eleven orders open their own detail page and edit the same row", async ({page}) => {
  test.setTimeout(120000);
  await login(page,"guest");
  const services = ["cleaning","linen","towels","toiletries","blanket","pillow","wifi","breakfast","minibar","early","late"];
  for (const slug of services) {
    await page.goto("/services");
    await page.locator(`a[href="/services/${slug}"]`).tap();
    await page.locator(".service-form textarea").fill("Тест " + slug);
    await page.getByText("Отправить заявку",{exact:true}).tap();
    await page.getByText("Посмотреть статус").tap();
    await expect(page.locator(".request-comment")).toHaveText("Тест " + slug);
    await expect(page.locator(".guest-request-head img")).toHaveAttribute("src",new RegExp(slug+"[.]png"));
    await expect(page.locator(".request-details")).toContainText("Время уточняется");
    const id = page.url();
    await page.getByText("Изменить детали").tap();
    await expect(page.locator(".service-form textarea")).toHaveValue("Тест " + slug);
    await page.locator(".service-form textarea").fill("Изменено " + slug);
    await page.getByText("Сохранить изменения").tap();
    await expect(page.locator(".request-comment")).toHaveText("Изменено " + slug);
    await expect(page).toHaveURL(id);
  }
  await page.goto("/requests");
  await expect(page.locator(".request-card")).toHaveCount(11);
});

test("admin stack accepts one card per swipe and archives finished orders", async ({browser,page}) => {
  await login(page,"guest");
  for (const slug of ["blanket","towels","pillow"]) {
    await page.goto("/services/"+slug);
    await page.getByText("Отправить заявку",{exact:true}).tap();
    await expect(page.getByText("Заявка отправлена")).toBeVisible();
  }
  const context = await browser.newContext({...test.info().project.use,viewport:{width:393,height:852},deviceScaleFactor:1});
  try {
    const staff=await context.newPage();
    await login(staff,"staff");
    await expect(staff.locator(".intake-card")).toHaveCount(3);
    await staff.screenshot({path:test.info().outputPath("stack.png")});
    for(let i=1;i<=3;i++){
      await expect(staff.locator(".depth-0")).toContainText(i+" из 3");
      const box = (await staff.locator(".intake-accept").boundingBox())!;
      await staff.mouse.move(70,box.y+55);
      await staff.mouse.down();
      await staff.mouse.move(240,box.y+55,{steps:10});
      await staff.mouse.up();
    }
    await expect(staff.getByText("Отлично!")).toBeVisible();
    await staff.getByText("К заявкам").tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(3);
    await staff.screenshot({path:test.info().outputPath("active.png")});
    await staff.getByRole("button",{name:"Выполнено"}).first().tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(2);
    await staff.getByText("Завершённые").tap();
    await expect(staff.getByText("Исполнено")).toBeVisible();
    await expect(staff.locator(".admin-request-card form")).toHaveCount(0);
  } finally {await context.close();}
});

test("AC-8: increment stops at nine and becomes available again at eight", async ({ page }) => {
  await login(page, "guest");
  await page.goto("/services/pillow");
  const quantity = page.getByRole("status", { name: "Выбранное количество", exact: true });
  const increment = page.getByRole("button", { name: "Увеличить количество", exact: true });
  for (let next = 2; next <= 9; next++) {
    await increment.tap();
    await expect(quantity).toHaveText(String(next));
  }
  await expect(increment).toBeDisabled();
  await page.getByRole("button", { name: "Уменьшить количество", exact: true }).tap();
  await expect(quantity).toHaveText("8");
  await expect(increment).toBeEnabled();
});

test("AC-6: rejected save never shows success or creates a visible order", async ({ page, request }) => {
  await login(page, "guest"); await page.goto("/services/pillow");
  await request.get("http://127.0.0.1:55433/qa/fail-write");
  await page.getByRole("button", { name: "Отправить заявку", exact: true }).tap();
  await expect(page.getByRole("heading", { name: "Не удалось отправить заявку", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Заявка отправлена", exact: true })).toHaveCount(0);
  await page.goto("/requests"); await expect(page.locator(".request-card")).toHaveCount(0);
});

test("Preview monitoring drill shows a product error and retry restores requests", async ({ page }) => {
  await login(page, "guest");
  await page.goto("/requests?monitor=read-error");
  await expect(page.getByRole("heading", { name: "Не удалось загрузить заявки", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Мои заявки", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Попробовать снова", exact: true }).tap();
  await expect(page).toHaveURL(/\/requests$/);
  await expect(page.getByRole("heading", { name: "Мои заявки", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Не удалось загрузить заявки", exact: true })).toHaveCount(0);
});
