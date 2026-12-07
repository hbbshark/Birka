import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default function SignupPage() {
  return <main className="home-page account-page">
    <h1>Регистрация</h1>
    <p>Создайте аккаунт гостя Birka.</p>
    <AuthForm mode="signup" />
    <Link href="/" className="secondary-action">На главную</Link>
  </main>;
}
