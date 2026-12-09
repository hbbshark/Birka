import { AuthForm } from "@/components/auth/auth-form";
import Link from "next/link";
import { TestLogin } from "@/components/auth/test-login";
import { headers } from "next/headers";
import { Suspense } from "react";
import { testLoginAllowed } from "@/lib/test-login-policy";

async function LocalAccounts() {
  if (process.env.NODE_ENV !== "development" || process.env.BIRKA_TEST_LOGIN_ENABLED !== "true") return null;
  const host = (await headers()).get("host");
  return testLoginAllowed(process.env.NODE_ENV, process.env.BIRKA_TEST_LOGIN_ENABLED, host) ? <TestLogin /> : null;
}

export default function LoginPage() {
  return <main className="home-page account-page">
    <h1>Вход</h1>
    <Suspense fallback={null}><LocalAccounts /></Suspense>
    <AuthForm mode="login" />
    <Link href="/signup" className="secondary-action">Нет аккаунта? Зарегистрируйтесь</Link>
  </main>;
}
