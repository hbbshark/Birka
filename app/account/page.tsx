import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/auth/auth-form";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import Image from "next/image";
import { normalizeContactPhone } from "@/lib/auth-validation";

async function Account() {
  let profile: { display_name: string; email: string; role: string } | null = null;
  let failed = false;
  let signedIn = false;
  let phone: string | undefined;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    signedIn = !!data.user;
    if (error && error.name !== "AuthSessionMissingError") failed = true;
    if (data.user) {
      phone = normalizeContactPhone(data.user.user_metadata?.contact_phone);
      const result = await supabase.from("profiles").select("display_name, email, role").eq("id", data.user.id).single();
      profile = result.data;
      failed = !!result.error;
    }
  } catch {
    failed = true;
  }
  if (!failed && profile?.role === "staff") redirect("/admin/account");
  if (failed) return <div className="account-form">
    <p role="alert" className="account-error">Не удалось загрузить профиль. Попробуйте обновить страницу.</p>
    {/* Full navigation retries the failed server read. */}
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
    <a className="secondary-action" href="/account">Попробовать снова</a>
    {signedIn && <SignOutButton />}
  </div>;
  if (!signedIn) redirect("/login");
  return <>
    <section className="profile-identity" aria-label="Профиль гостя">
      <div className="profile-avatar" aria-hidden="true">{Array.from(profile?.display_name ?? "Г")[0]?.toLocaleUpperCase("ru")}</div>
      <h2>{profile?.display_name}</h2><p>Рады, что вы с нами</p>
    </section>
    <section className="profile-personal">
    <h2>Личные данные</h2>
    <dl className="profile-data">
      <div className="profile-data-row"><span className="profile-data-icon"><Image src="/birka/account.svg" width={22} height={24.5} alt="" unoptimized /></span><div><dt>Имя</dt><dd>{profile?.display_name}</dd></div></div>
      <div className="profile-divider" />
      <div className="profile-data-row"><span className="profile-data-icon"><Image src="/birka/phone.svg" width={15.9642} height={15.9642} alt="" unoptimized /></span><div><dt>Номер телефона</dt><dd>{phone || "Не указан"}</dd></div></div>
      <div className="profile-divider" />
      <div className="profile-data-row"><span className="profile-data-icon"><Image src="/birka/mail.svg" width={20} height={20} alt="" unoptimized /></span><div><dt>Электронная почта</dt><dd>{profile?.email || "Не указана"}</dd></div></div>
    </dl>
    </section>
    <aside className="profile-contact-hint"><span className="profile-info-icon"><Image src="/birka/info.svg" width={24} height={24} alt="" unoptimized /></span><p>Эти контакты помогут команде отеля связаться с вами по вопросам проживания.</p></aside>
    <SignOutButton />
  </>;
}

export default function AccountPage() {
  return <><main className="catalog-page design-page profile-page">
    <header className="catalog-header"><h1>Личный кабинет</h1></header>
    <Suspense fallback={<LoadingSpinner label="Загружаем профиль" />}><Account /></Suspense>
  </main><BottomNavigation activeTab="account" /></>;
}
