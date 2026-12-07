import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default function LoginPage() {
  return <main className="home-page account-page">
    <h1>Вход в Birka</h1>
    <p>Войдите, чтобы управлять своими заявками.</p>
    <AuthForm mode="login" />
    <Link href="/" className="secondary-action">На главную</Link>
  </main>;
}
