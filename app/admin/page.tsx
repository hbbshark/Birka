import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminRequestCard, type AdminRequest } from "@/components/admin/admin-request-card";
import { RequestsRefresh } from "@/components/requests/requests-refresh";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { InfoCard } from "@/components/ui/info-card";

type Search = Promise<{ tab?: string; page?: string }>;

async function AdminRequests({ searchParams }: { searchParams: Search }) {
  const { tab, page: value } = await searchParams;
  const working = tab === "working";
  const page = value && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
  const pageSize = 20;
  const href = (number: number) => `/admin?tab=${working ? "working" : "new"}&page=${number}`;
  let context;
  let rows: AdminRequest[] = [];
  let total = 0;
  let failed = false;
  try {
    context = await requestContext();
    if (context?.staff) {
      const { supabase } = context;
      const read = (columns: string) => supabase.from("service_requests").select(columns, { count: "exact" })
        .in("status", working ? ["in_progress", "paused"] : ["pending"])
        .order("created_at", { ascending: false }).order("id", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1).returns<AdminRequest[]>();
      let result = await read("id,room_number,quantity,unit_price,total_amount,comment,status,created_at,updated_at,requested_time,pricing_pending,service:services(name,slug),guest:profiles(display_name)");
      if (result.error && ["42703", "PGRST204"].includes(result.error.code)) result = await read("id,room_number,quantity,unit_price,total_amount,comment,status,created_at,updated_at,service:services(name,slug),guest:profiles(display_name)");
      failed = !!result.error;
      rows = result.data ?? [];
      total = result.count ?? 0;
    }
  } catch { failed = true; }
  if (!failed && !context) redirect("/login");
  if (!failed && !context?.staff) redirect("/requests");
  if (failed) return <><InfoCard title="Не удалось загрузить заявки" tone="danger">Проверьте соединение и попробуйте ещё раз.</InfoCard>
    {/* A full navigation retries the failed server read. */}
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
    <a className="primary-action" href="/admin">Попробовать снова</a></>;
  const day = new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", year: "numeric", month: "numeric", day: "numeric" });
  const today = day.format(new Date());
  const clock = new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", hour: "2-digit", minute: "2-digit" });
  return <>
    <RequestsRefresh />
    <nav className="status-tabs admin-tabs" aria-label="Разделы заявок администратора">
      <Link href="/admin" aria-current={!working ? "page" : undefined}>Новые</Link>
      <Link href="/admin?tab=working" aria-current={working ? "page" : undefined}>В работе</Link>
    </nav>
    {rows.length ? <div className="admin-request-list">{rows.map(request => {
      const date = new Date(request.created_at);
      return <AdminRequestCard key={request.id} request={request} dateLabel={`${day.format(date) === today ? "Сегодня" : day.format(date)}, ${clock.format(date)}`} />;
    })}</div> : <InfoCard title={page > 1 ? "На этой странице заявок нет" : working ? "Нет заявок в работе" : "Новых заявок пока нет"}>{working ? "Здесь появятся заявки, которые вы взяли в работу." : "Новые заявки гостей появятся здесь."}</InfoCard>}
    {(page > 1 || page * pageSize < total) && <nav className="request-pagination" aria-label="Страницы заявок">
      {page > 1 && <Link className="secondary-action" href={href(page - 1)}>Назад</Link>}
      {page * pageSize < total && <Link className="secondary-action" href={href(page + 1)}>Далее</Link>}
    </nav>}
  </>;
}

export default function AdminPage({ searchParams }: { searchParams: Search }) {
  return <main className="catalog-page design-page admin-page"><AdminHeader /><Suspense fallback={<LoadingSpinner label="Загружаем заявки гостей" />}><AdminRequests searchParams={searchParams} /></Suspense></main>;
}
