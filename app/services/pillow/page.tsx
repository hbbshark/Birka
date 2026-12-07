import { Suspense } from "react";
import { Catalog } from "@/components/services/catalog";
import { PillowForm } from "@/components/services/pillow-form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";

type Search = Promise<{ state?: string }>;

async function PillowContent({ searchParams }: { searchParams: Search }) {
  const { state } = await searchParams;
  if (state === "success" || state === "error") {
    return <><Catalog /><PillowForm unitPrice={100} demo={state} /></>;
  }
  let context;
  let price = 0;
  let failed = false;
  try {
    context = await requestContext();
    if (context) {
      const { data, error } = await context.supabase.from("services").select("price").eq("slug", "pillow").eq("is_active", true).maybeSingle();
      price = Number(data?.price);
      failed = !!error || !data || !Number.isFinite(price) || price < 0;
    }
  } catch { failed = true; }
  if (failed) return <main className="home-page account-page">
    <h1>Услуга временно недоступна</h1>
    <p role="alert" className="account-error">Не удалось получить тариф или проверить аккаунт. Заявка не отправлена.</p>
    <a className="primary-action" href="/services/pillow">Попробовать снова</a>
    <Link className="secondary-action" href="/account">Проверить аккаунт</Link>
    <Link className="secondary-action" href="/services">Вернуться к услугам</Link>
  </main>;
  if (!context) redirect("/login");
  return <><Catalog /><PillowForm unitPrice={price} /></>;
}

export default function PillowPage({ searchParams }: { searchParams: Search }) {
  return <Suspense fallback={<main className="home-page"><p role="status">Проверяем доступность услуги…</p></main>}><PillowContent searchParams={searchParams} /></Suspense>;
}
