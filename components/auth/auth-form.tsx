"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signOut, signUp } from "@/app/auth/actions";
import { InputField } from "@/components/ui/input-field";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signingUp = mode === "signup";
  const [state, action, pending] = useActionState(signingUp ? signUp : signIn, {});

  return (
    <form action={action} className="account-form">
      <div className="auth-fields">
        {signingUp && <InputField id="auth-name" label="Имя" name="name" autoComplete="given-name" required maxLength={80} />}
        {signingUp && <InputField id="auth-phone" label="Номер телефона" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 (999) 123-45-67" required maxLength={40} />}
        <InputField id="auth-email" label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
        <InputField id="auth-password" label="Пароль" name="password" type="password" autoComplete={signingUp ? "new-password" : "current-password"} required minLength={8} maxLength={128} aria-describedby="password-help" />
      </div>
      <p id="password-help" className="account-note">От 8 до 128 символов.</p>
      {state.error && <p className="account-error" role="alert">{state.error}</p>}
      {state.notice && <p className="account-notice" role="status">{state.notice}</p>}
      <button className="primary-action" disabled={pending}>
        {pending ? "Подождите…" : signingUp ? "Зарегистрироваться" : "Войти"}
      </button>
      {signingUp && <Link href="/login" className="secondary-action">Уже есть аккаунт? Войти</Link>}
    </form>
  );
}

export function SignOutButton() {
  const [state, action, pending] = useActionState(signOut, {});
  return <form action={action} className="account-form">
    {state.error && <p className="account-error" role="alert">{state.error}</p>}
    <button className="secondary-action profile-sign-out" disabled={pending}>{pending ? "Выходим…" : "Выйти из аккаунта"}</button>
  </form>;
}
