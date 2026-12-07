import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/auth/auth-form";
import { BottomNavigation } from "@/components/home/bottom-navigation";

async function Account() {
  let profile: { display_name: string; role: string; room_number: string } | null = null;
  let failed = false;
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    signedIn = !!data.user;
    if (error && error.name !== "AuthSessionMissingError") failed = true;
    if (data.user) {
      const result = await supabase.from("profiles").select("display_name, role, room_number").eq("id", data.user.id).single();
      profile = result.data;
      failed = !!result.error;
    }
  } catch {
    failed = true;
  }
  if (failed) return <div className="account-form">
    <p role="alert" className="account-error">Не удалось загрузить профиль. Попробуйте обновить страницу.</p>
    <a className="secondary-action" href="/account">Попробовать снова</a>
    {signedIn && <SignOutButton />}
  </div>;
  if (!signedIn) redirect("/login");
  return <>
    <dl className="account-details">
      <div><dt>Имя</dt><dd>{profile?.display_name}</dd></div>
      <div><dt>Роль</dt><dd>{profile?.role === "staff" ? "Сотрудник" : "Гость"}</dd></div>
      <div><dt>Номер</dt><dd>{profile?.room_number}</dd></div>
    </dl>
    <Link className="primary-action" href="/requests">{profile?.role === "staff" ? "Все заявки" : "Мои заявки"}</Link>
    <SignOutButton />
  </>;
}

export default function AccountPage() {
  return <><main className="home-page account-page">
    <h1>Профиль</h1>
    <Suspense fallback={<p role="status">Загружаем профиль…</p>}><Account /></Suspense>
    <Link href="/" className="secondary-action">На главную</Link>
  </main><BottomNavigation activeTab="account" /></>;
}
