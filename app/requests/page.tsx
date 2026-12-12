import { LoadingSpinner } from "@/components/ui/loading-spinner";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { RequestCard } from "@/components/requests/request-card";
import { requestContext } from "@/lib/requests-server";
import type { ServiceRequest } from "@/lib/requests";
import { InfoCard } from "@/components/ui/info-card";
import { RequestsRefresh } from "@/components/requests/requests-refresh";
import { reportRequestsLoadFailure, simulateRequestsReadFailure } from "@/lib/requests-monitoring";

type Search = Promise<{ page?: string; tab?: string; monitor?: string }>;

async function Requests({ searchParams }: { searchParams: Search }) {
  const { page: value, tab, monitor } = await searchParams;
  const archived = tab === "completed";
  const href = (number: number) => `/requests?tab=${archived ? "completed" : "active"}&page=${number}`;
  const page = value && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
  const pageSize = 20;
  let context;
  let rows: ServiceRequest[] = [];
  let total = 0;
  let failed = false;
  try {
    context = await requestContext();
    if (context && !context.staff) {
      simulateRequestsReadFailure(monitor);
      let query = context.supabase.from("service_requests").select(
        "id,room_number,quantity,unit_price,total_amount,comment,status,created_at,updated_at,requested_time,pricing_pending,service:services(name,slug)",
        { count: "exact" },
      );
      if (!context.staff) query = query.eq("user_id", context.userId);
      query = query.in("status", archived ? ["completed", "cancelled"] : ["pending", "in_progress", "paused"]);
      let result = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1).returns<ServiceRequest[]>();
      if (result.error && ["42703", "PGRST204"].includes(result.error.code)) {
        let legacyQuery = context.supabase.from("service_requests").select("id,room_number,quantity,unit_price,total_amount,comment,status,created_at,updated_at,service:services(name,slug)", { count: "exact" });
        if (!context.staff) legacyQuery = legacyQuery.eq("user_id", context.userId);
        result = await legacyQuery.in("status", archived ? ["completed", "cancelled"] : ["pending", "in_progress", "paused"])
          .order("created_at", { ascending: false }).order("id", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1).returns<ServiceRequest[]>();
      }
      rows = result.data ?? [];
      total = result.count ?? 0;
      failed = !!result.error;
    }
  } catch { failed = true; }
  if (context?.staff) redirect("/admin");
  if (failed) {
    reportRequestsLoadFailure();
    return <section className="screen-state screen-state-error" aria-label="Ошибка загрузки заявок">
    <header className="catalog-header"><h1>Заявки</h1></header>
    <InfoCard title="Не удалось загрузить заявки" tone="danger">Проверьте соединение и попробуйте ещё раз.</InfoCard>
    {/* Full navigation retries the failed server read. */}
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
    <a className="primary-action" href="/requests">Попробовать снова</a>
    <Link href="/account" className="secondary-action">Проверить аккаунт</Link>
  </section>;
  }
  if (!context) redirect("/login");
  return <>
    <RequestsRefresh />
    <header className="catalog-header"><h1>{context.staff ? "Все заявки" : "Мои заявки"}</h1></header>
    <nav className="status-tabs" aria-label="Разделы заявок">
      <Link href="/requests" aria-current={!archived ? "page" : undefined}>Активные</Link>
      <Link href="/requests?tab=completed" aria-current={archived ? "page" : undefined}>Завершенные</Link>
    </nav>
    {!rows.length ? <>
      <InfoCard title={page > 1 ? "На этой странице заявок нет" : archived ? "Здесь отображаются выполненные заявки" : "Здесь появятся ваши заявки"}>
        {page > 1 ? "Вернитесь к началу списка." : archived ? "После завершения предоставления услуги её статус сохранится здесь." : "Выберите услугу — после заказа её статус сохранится здесь."}
      </InfoCard>
      {page > 1 && <Link href="/requests" className="secondary-action">К началу списка</Link>}
    </> : <div className="request-list">{rows.map(request => <RequestCard key={request.id} request={request} staff={context.staff} />)}</div>}
    <nav className="request-pagination" aria-label="Страницы заявок">
      {page > 1 && <Link href={href(page - 1)} className="secondary-action">Назад</Link>}
      {page * pageSize < total && <Link href={href(page + 1)} className="secondary-action">Далее</Link>}
    </nav>
    <BottomNavigation activeTab="requests" />
  </>;
}

export default function RequestsPage({ searchParams }: { searchParams: Search }) {
  return <>
    <main className="catalog-page design-page">
      <Suspense fallback={<LoadingSpinner label="Загружаем заявки" />}><Requests searchParams={searchParams} /></Suspense>
    </main>
  </>;
}
