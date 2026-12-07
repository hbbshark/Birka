"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signOut, signUp } from "@/app/auth/actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signingUp = mode === "signup";
  const [state, action, pending] = useActionState(signingUp ? signUp : signIn, {});

  return (
    <form action={action} className="account-form">
      {signingUp && <label className="account-field">Имя
        <input name="name" autoComplete="given-name" required maxLength={80} />
      </label>}
      <label className="account-field">Email
        <input name="email" type="email" autoComplete="email" required maxLength={254} />
      </label>
      <label className="account-field">Пароль
        <input name="password" type="password" autoComplete={signingUp ? "new-password" : "current-password"} required minLength={8} maxLength={128} aria-describedby="password-help" />
      </label>
      <p id="password-help" className="account-note">От 8 до 128 символов.</p>
      {state.error && <p className="account-error" role="alert">{state.error}</p>}
      {state.notice && <p className="account-notice" role="status">{state.notice}</p>}
      <button className="primary-action" disabled={pending}>
        {pending ? "Подождите…" : signingUp ? "Зарегистрироваться" : "Войти"}
      </button>
      <Link href={signingUp ? "/login" : "/signup"} className="secondary-action">
        {signingUp ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
      </Link>
    </form>
  );
}

export function SignOutButton() {
  const [state, action, pending] = useActionState(signOut, {});
  return <form action={action} className="account-form">
    {state.error && <p className="account-error" role="alert">{state.error}</p>}
    <button className="primary-action" disabled={pending}>{pending ? "Выходим…" : "Выйти из аккаунта"}</button>
  </form>;
}
