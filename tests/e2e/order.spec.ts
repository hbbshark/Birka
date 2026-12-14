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
  await expect(page).toHaveURL(/\/requests$/);
  await page.reload();
  await expect(page.locator(".request-card")).toHaveCount(1);
  await expect(page.locator(".request-card")).toContainText("200");
  await expect(page.locator(".request-status")).toHaveText("В обработке");
  await page.locator(".request-disclosure > summary").tap();
  await expect(page.locator(".request-comment")).toHaveText("Оставьте у двери");

  const otherContext = await browser.newContext({ ...test.info().project.use });
  const staffContext = await browser.newContext({ ...test.info().project.use });
  try {
    const other = await otherContext.newPage();
    await login(other, "guest-b"); await other.goto("/requests");
    await expect(other.locator(".request-card")).toHaveCount(0);
    const staff = await staffContext.newPage(); await login(staff, "staff");
    await expect(staff.locator(".admin-request-card")).toHaveCount(1);
    await staff.getByRole("button", { name: "Взять в работу", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(0);
    await staff.getByRole("link", { name: "В работе", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(1);
    await page.reload(); await expect(page.locator(".request-status")).toHaveText("В работе");
    await staff.getByRole("button", { name: "Выполнено", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(0);
    await page.reload(); await expect(page.locator(".request-card")).toHaveCount(0);
    await page.getByRole("link", { name: "Завершенные", exact: true }).tap();
    await expect(page).toHaveURL(/\/requests\?tab=completed$/);
    await page.reload(); await expect(page.locator(".request-status")).toHaveText("Исполнено");
    await expect(page.locator(".request-card")).toContainText("200");

    await page.goto("/services/pillow");
    await page.getByRole("button", { name: "Отправить заявку", exact: true }).tap();
    await expect(page.getByRole("heading", { name: "Заявка отправлена", exact: true })).toBeVisible();
    await staff.goto("/admin");
    await staff.getByRole("button", { name: "Взять в работу", exact: true }).tap();
    await staff.getByRole("link", { name: "В работе", exact: true }).tap();
    await staff.getByRole("button", { name: "Отменить", exact: true }).tap();
    await expect(staff.locator(".admin-request-card")).toHaveCount(0);
    await page.goto("/requests?tab=completed");
    await expect(page.locator(".request-card")).toHaveCount(2);
    await expect(page.locator(".request-status").filter({ hasText: "Отменен" })).toHaveCount(1);
    await page.goto("/"); await expect(page.locator(".stay-total")).toContainText("200");
  } finally { await otherContext.close(); await staffContext.close(); }
});

test("AC-8: increment stops at six and becomes available again at five", async ({ page }) => {
  await login(page, "guest");
  await page.goto("/services/pillow");
  const quantity = page.getByRole("status", { name: "Выбранное количество", exact: true });
  const increment = page.getByRole("button", { name: "Увеличить количество", exact: true });
  for (let next = 2; next <= 6; next++) {
    await increment.tap();
    await expect(quantity).toHaveText(String(next));
  }
  await expect(increment).toBeDisabled();
  await page.getByRole("button", { name: "Уменьшить количество", exact: true }).tap();
  await expect(quantity).toHaveText("5");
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
