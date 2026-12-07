"use client";

import { useActionState } from "react";
import { testSignIn } from "@/app/auth/test-actions";

export function TestLogin() {
  const [state, action, pending] = useActionState(testSignIn, {});
  return <section className="account-form" aria-label="Тестовые аккаунты">
    <h2>Быстрый вход для тестов</h2>
    <p className="account-note">Локальная разработка · существующие аккаунты</p>
    <form action={action} className="account-form">
      <button className="primary-action" name="account" value="guest_a" disabled={pending}>Гость А</button>
      <button className="primary-action" name="account" value="guest_b" disabled={pending}>Гость Б</button>
      <button className="primary-action" name="account" value="staff" disabled={pending}>Сотрудник</button>
      {pending && <p role="status">Входим…</p>}
      {state.error && <p className="account-error" role="alert">{state.error}</p>}
    </form>
  </section>;
}
