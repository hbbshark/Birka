import { LoadingSpinner } from "@/components/ui/loading-spinner";
import Link from "next/link";
import { Suspense } from "react";
import { HomeState } from "@/components/services/home-state";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { HomeIcon } from "@/components/home/home-icon";
import { ServiceShortcuts } from "@/components/home/service-shortcuts";
import { StayCard } from "@/components/home/stay-card";
import { requestContext } from "@/lib/requests-server";
import { redirect } from "next/navigation";
import { InfoCard } from "@/components/ui/info-card";

async function HomeContent() {
  let context;
  let totalCents = 0;
  let hasOrders = false;
  let activeStatus: string | undefined;
  try {
    context = await requestContext();
    if (context) {
      // Explicit owner filter also prevents staff from seeing other guests' totals here.
      // Read all pages rather than silently truncating the receipt at the API row limit.
      for (let offset = 0; ; offset += 500) {
        const result = await context.supabase.from("service_requests")
          .select("status,total_amount").eq("user_id", context.userId).neq("status", "cancelled")
          .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 499);
        if (result.error || !result.data) throw new Error("Requests unavailable");
        for (const row of result.data) {
          const amount = Number(row.total_amount);
          if (!Number.isFinite(amount) || amount < 0) throw new Error("Invalid amount");
          hasOrders = true;
          totalCents += Math.round(amount * 100);
          if (!activeStatus && ["pending", "in_progress", "paused"].includes(row.status)) activeStatus = row.status;
        }
        if (result.data.length < 500) break;
      }
    }
  } catch {
    // A full reload retries the failed server read even when the current URL is '/'.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    return <main className="home-page"><InfoCard title="Не удалось загрузить главную" tone="danger">Обновите страницу, чтобы проверить свои заявки и сумму услуг.</InfoCard><a className="primary-action" href="/">Попробовать снова</a></main>;
  }
  if (!context) redirect("/login");
  const statusText = activeStatus === "pending" ? "Ищем для вас подушку" : activeStatus === "in_progress" ? "Ваша заявка в процессе" : "Ваша заявка приостановлена";
  return <HomeState>
      <main className={`home-page${hasOrders ? " home-with-orders" : ""}`}>
        {activeStatus && <Link className="booking-link order-progress" href="/requests"><span>{statusText}</span><HomeIcon name="chevron-right" /></Link>}
        <h1 className="welcome">Добро пожаловать,<br />Имя</h1>
        <StayCard total={hasOrders ? totalCents / 100 : undefined} />
        <Link className="booking-link" href="/bookings" prefetch={false}>
          <HomeIcon name="switch-booking" /><span>Мои бронирования</span>
        </Link>
        <section className="services-section" aria-labelledby="services-title">
          <Link className="services-heading" href="/services" prefetch={false}><h2 id="services-title">Услуги</h2><HomeIcon name="chevron-right" /></Link>
          <ServiceShortcuts />
        </section>
      </main>
      <BottomNavigation />
    </HomeState>;
}

export default function Home() {
  return <Suspense fallback={<main className="home-page"><LoadingSpinner label="Загружаем главную" /></main>}><HomeContent /></Suspense>;
}
