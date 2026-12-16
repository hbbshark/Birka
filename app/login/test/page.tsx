import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TestLogin } from "@/components/auth/test-login";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { testLoginEnabled } from "@/lib/test-login-enabled";

async function Accounts() {
  if (!await testLoginEnabled()) redirect("/login");
  return <main className="home-page account-page login-page">
    <h1>Тестовый вход</h1>
    <TestLogin publicDemo={process.env.NODE_ENV === "production"} />
    <Link href="/login" className="secondary-action">Войти по email и паролю</Link>
  </main>;
}

export default function TestLoginPage() {
  return <Suspense fallback={<LoadingSpinner />}><Accounts /></Suspense>;
}
