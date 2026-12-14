import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { AdminFeed, type AdminRequest } from "@/components/admin/admin-request-card";
import { RequestsRefresh } from "@/components/requests/requests-refresh";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { InfoCard } from "@/components/ui/info-card";
import "./admin.css";

type Search = Promise<{ tab?: string; page?: string }>;

async function AdminRequests({ searchParams }: { searchParams: Search }) {
  const { tab, page: value } = await searchParams;
  const archive = tab === "completed";
  const page = value && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
  const size = 20;
  const context = await requestContext().catch(() => undefined);
  if (context === null) redirect("/login");
  if (context && !context.staff) redirect("/requests");
  if (context) {
    const read = (states: string[], offset: number, limit: number, ascending = false) =>
      context.supabase.from("service_requests")
        .select("id,request_number,room_number,quantity,comment,status,created_at,updated_at,requested_time,expected_at,service:services(name,slug),guest:profiles(display_name)", { count: "exact" })
        .in("status", states).order(ascending ? "created_at" : "updated_at", { ascending })
        .order("id", { ascending }).range(offset, offset + limit - 1).returns<AdminRequest[]>();
    const [queue, list] = await Promise.all([
      read(["pending"], 0, 3, true),
      read(archive ? ["completed","cancelled"] : ["in_progress","paused"], (page-1)*size, size),
    ]);
    if (queue.data && list.data) {
      if (page > 1 && !list.data.length) redirect("/admin?tab=" + (archive ? "completed" : "active"));
      return <>
        <RequestsRefresh />
        <AdminFeed key={tab ?? "entry"} entry={!tab || tab === "new"} queue={queue.data} remaining={queue.count ?? queue.data.length}
          rows={list.data} archive={archive} page={page} more={page*size < (list.count ?? 0)} />
      </>;
    }
  }
  return <main className="catalog-page design-page"><InfoCard title="Не удалось загрузить заявки" tone="danger">Проверьте соединение и попробуйте ещё раз.</InfoCard>
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
    <a className="primary-action" href="/admin">Попробовать снова</a></main>;
}

export default function AdminPage({ searchParams }: { searchParams: Search }) {
  return <Suspense fallback={<LoadingSpinner label="Загружаем заявки гостей" />}><AdminRequests searchParams={searchParams} /></Suspense>;
}
