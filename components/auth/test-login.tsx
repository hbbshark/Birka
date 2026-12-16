"use client";

import { useActionState } from "react";
import { testSignIn } from "@/app/auth/test-actions";

export function TestLogin({ publicDemo = false }: { publicDemo?: boolean }) {
  const [state, action, pending] = useActionState(testSignIn, {});
  return <section className="account-form" aria-label="Тестовые аккаунты">
    {publicDemo && <p className="account-note">Аккаунты общие. Ваши изменения увидят другие участники тестирования.</p>}
    <form action={action} className="account-form">
      <button className="primary-action" name="account" value="guest_a" disabled={pending}>Гость А</button>
      <button className="primary-action" name="account" value="guest_b" disabled={pending}>Гость Б</button>
      <button className="primary-action" name="account" value="staff" disabled={pending}>Администратор</button>
      {pending && <p role="status">Входим…</p>}
      {state.error && <p className="account-error" role="alert">{state.error}</p>}
    </form>
  </section>;
}
