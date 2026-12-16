import { AuthForm } from "@/components/auth/auth-form";

export default function SignupPage() {
  return <main className="home-page account-page">
    <h1>Регистрация</h1>
    <AuthForm mode="signup" />
  </main>;
}
