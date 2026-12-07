import Link from "next/link";

export default function AuthErrorPage() {
  return <main className="home-page account-page">
    <h1>Не удалось подтвердить вход</h1>
    <p>Ссылка могла устареть или открыться в другом браузере. Если email уже подтверждён, войдите с паролем.</p>
    <Link href="/login" className="primary-action">Перейти ко входу</Link>
    <Link href="/signup" className="secondary-action">Вернуться к регистрации</Link>
  </main>;
}
