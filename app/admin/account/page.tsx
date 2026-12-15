import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { normalizeContactPhone } from "@/lib/auth-validation";
import { AdminHeader } from "@/components/admin/admin-header";
import { SignOutButton } from "@/components/auth/auth-form";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { InfoCard } from "@/components/ui/info-card";

async function AdminAccount() {
  let context;
  let email = "";
  let phone: string | undefined;
  let failed = false;
  try {
    context = await requestContext();
    if (context?.staff) {
      const { data, error } = await context.supabase.auth.getUser();
      if (error || !data.user) throw new Error("Account unavailable");
      email = data.user.email ?? "";
      phone = normalizeContactPhone(data.user.user_metadata?.contact_phone);
    }
  } catch { failed = true; }
  if (!failed && !context) redirect("/login");
  if (!failed && !context?.staff) redirect("/requests");
  if (failed) return <InfoCard title="Не удалось загрузить профиль" tone="danger">Обновите страницу и попробуйте снова.</InfoCard>;
  return <>
    <section className="profile-identity" aria-label="Профиль администратора">
      <div className="profile-avatar" aria-hidden="true">А</div><h2>Администратор</h2>
    </section>
    <dl className="profile-data">
      <div className="profile-data-row"><span className="profile-data-icon"><Image src="/birka/admin-phone.svg" width={15.9642} height={15.9642} alt="" unoptimized /></span><div><dt>Рабочий телефон</dt><dd>{phone || "Не указан"}</dd></div></div>
      <div className="profile-divider" />
      <div className="profile-data-row"><span className="profile-data-icon"><Image src="/birka/mail.svg" width={20} height={20} alt="" unoptimized /></span><div><dt>Рабочая почта</dt><dd>{email || "Не указана"}</dd></div></div>
    </dl>
    <Link href="/chat" className="secondary-action">Обращения в поддержку</Link>
    <SignOutButton />
  </>;
}

export default function AdminAccountPage() {
  return <main className="catalog-page design-page admin-page admin-profile"><AdminHeader profile /><Suspense fallback={<LoadingSpinner label="Загружаем профиль администратора" />}><AdminAccount /></Suspense></main>;
}
