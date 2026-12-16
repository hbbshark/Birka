import { LoadingSpinner } from "@/components/ui/loading-spinner";
import Link from "next/link";
import { stays, type Stay } from "@/lib/stays";
import { FirstStay, FindStay } from "@/components/home/first-stay";
import { Suspense } from "react";
import { HomeState } from "@/components/services/home-state";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { HomeIcon } from "@/components/home/home-icon";
import { ServiceShortcuts } from "@/components/home/service-shortcuts";
import { StayCard } from "@/components/home/stay-card";
import { Greeting } from "@/components/home/greeting";
import { requestContext } from "@/lib/requests-server";
import { redirect } from "next/navigation";
import { getServiceDefinition } from "@/lib/service-order";
import { InfoCard } from "@/components/ui/info-card";
import { RequestsRefresh } from "@/components/requests/requests-refresh";

type HomeOrderRow = { booking_id?: string | null; id: string; status: string; total_amount: number; pricing_pending?: boolean; service: { slug?: string } | null };

async function HomeContent({searchParams}: PageProps<"/">) {
  let context;
  let stay: Stay | null | undefined;
  let checkFirstStay = false;
  let totalCents = 0;
  let hasOrders = false;
  let hasPendingPrices = false;
  let activeId: string | undefined;
  let activeSlug: string | undefined;
  let activeStatus: string | undefined;
  try {
    context = await requestContext();
    if (context && !context.staff) {
      const list = await stays(context.supabase, context.userId);
      checkFirstStay = list?.length === 0;
      stay = list?.find(b => b.state === "active") ?? list?.find(b => b.welcome_pending) ?? (list ? null : undefined);
      // Explicit owner filter also prevents staff from seeing other guests' totals here.
      // Read all pages rather than silently truncating the receipt at the API row limit.
      for (let offset = 0; stay !== null && !stay?.welcome_pending; offset += 500) {
        let result = await context.supabase.from("service_requests")
          .select(stay ? "id,booking_id,status,total_amount,pricing_pending,service:services(slug)" : "id,status,total_amount,pricing_pending,service:services(slug)").eq("user_id", context.userId).neq("status", "cancelled")
          .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 499).returns<HomeOrderRow[]>();
        // Keep the current app usable until the reviewed migration is applied by its owner.
        if (result.error && ["42703", "PGRST204"].includes(result.error.code)) {
          result = await context.supabase.from("service_requests").select("id,status,total_amount,service:services(slug)")
            .eq("user_id", context.userId).neq("status", "cancelled")
            .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 499).returns<HomeOrderRow[]>();
        }
        if (result.error || !result.data) throw new Error("Requests unavailable");
        for (const row of result.data) {
          if (stay && (row.booking_id ? row.booking_id !== stay.id : stay.code !== "1001")) continue;
          const amount = Number(row.total_amount);
          if (!Number.isFinite(amount) || amount < 0) throw new Error("Invalid amount");
          hasOrders = true;
          if (row.pricing_pending) hasPendingPrices = true;
          else totalCents += Math.round(amount * 100);
          if (!activeStatus && ["pending", "in_progress", "paused"].includes(row.status)) {
            activeId = row.id;
            activeStatus = row.status;
            const service = row.service as unknown as { slug?: string } | null;
            activeSlug = service?.slug;
          }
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
  if (context.staff) redirect("/admin");
  const statusText = activeStatus === "pending" ? (getServiceDefinition(activeSlug ?? "")?.pendingText ?? "Ваша заявка в обработке") : activeStatus === "in_progress" ? "Ваша заявка в работе" : "Ваша заявка приостановлена";
  const home = <>
      <main className={`home-page${hasOrders ? " home-with-orders" : ""}`}>
        {activeStatus && <Link className="booking-link order-progress" href={activeId ? `/requests/${activeId}` : "/requests"}><span>{statusText}</span><HomeIcon name="chevron-right" /></Link>}
        <Greeting name={context.displayName} login={context.userId + ":" + context.signedInAt}
          firstStay={!!stay?.welcome_pending} />
        {stay === null ? <Link href="/bookings?view=add" className="primary-action">Добавить бронирование</Link> : <StayCard stay={stay} profileRoom={context.profileRoom} total={hasOrders ? totalCents / 100 : undefined} hasPendingPrices={hasPendingPrices} />}
        <Link className="booking-link" href="/bookings" prefetch={false}>
          <HomeIcon name="switch-booking" /><span>Мои бронирования</span>
        </Link>
        <section className="services-section" aria-labelledby="services-title">
          <Link className="services-heading" href="/services" prefetch={false}><h2 id="services-title">Услуги</h2><HomeIcon name="chevron-right" /></Link>
          <ServiceShortcuts />
        </section>
      </main>
      <BottomNavigation />
    </>;
  const replay = process.env.NODE_ENV === "development" && stay?.state === "active"
    && (await searchParams).state === "first-stay";
  return <HomeState>
    {checkFirstStay ? <FindStay>{home}</FindStay> : stay && (stay.welcome_pending || replay)
      ? <FirstStay key={stay.id} stay={stay} replay={replay}>{home}</FirstStay>
      : <><RequestsRefresh />{home}</>}
  </HomeState>;
}

export default function Home(props: PageProps<"/">) {
  return <Suspense fallback={<main className="home-page"><LoadingSpinner label="Загружаем главную" /></main>}><HomeContent {...props} /></Suspense>;
}
