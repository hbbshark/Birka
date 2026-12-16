import { AuthForm } from "@/components/auth/auth-form";
import Link from "next/link";
import { Suspense } from "react";
import { testLoginEnabled } from "@/lib/test-login-enabled";

async function TestLoginLink() {
  if (!await testLoginEnabled()) return null;
  return <Link href="/login/test" className="secondary-action test-login-link">Тестовый вход</Link>;
}

export default function LoginPage() {
  return <main className="home-page account-page login-page">
    <h1>Вход</h1>
    <AuthForm mode="login" />
    <Link href="/signup" className="secondary-action">Нет аккаунта? Зарегистрируйтесь</Link>
    <Suspense fallback={null}><TestLoginLink /></Suspense>
  </main>;
}
