import { AuthForm } from "@/components/auth/auth-form";
import Link from "next/link";
import { TestLogin } from "@/components/auth/test-login";
import { headers } from "next/headers";
import { Suspense } from "react";
import { loginRequestHost, testLoginAllowed } from "@/lib/test-login-policy";

async function QuickAccounts() {
  const mode = process.env.NODE_ENV;
  if (mode !== "development" && mode !== "production") return null;
  if (mode === "development" ? process.env.BIRKA_TEST_LOGIN_ENABLED !== "true" : process.env.BIRKA_DEMO_LOGIN_ENABLED !== "true") return null;
  const host = loginRequestHost(await headers());
  return testLoginAllowed(mode, process.env.BIRKA_TEST_LOGIN_ENABLED, host, process.env.BIRKA_DEMO_LOGIN_ENABLED, process.env.BIRKA_DEMO_LOGIN_HOSTS) ? <TestLogin publicDemo={mode === "production"} /> : null;
}

export default function LoginPage() {
  return <main className="home-page account-page">
    <h1>Вход</h1>
    <Suspense fallback={null}><QuickAccounts /></Suspense>
    <AuthForm mode="login" />
    <Link href="/signup" className="secondary-action">Нет аккаунта? Зарегистрируйтесь</Link>
  </main>;
}
