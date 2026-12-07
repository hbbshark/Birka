import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { RequestCard } from "@/components/requests/request-card";
import { requestContext } from "@/lib/requests-server";
import type { ServiceRequest } from "@/lib/requests";

type Search = Promise<{ page?: string }>;

async function Requests({ searchParams }: { searchParams: Search }) {
  const { page: value } = await searchParams;
  const page = value && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
  const pageSize = 20;
  let context;
  let rows: ServiceRequest[] = [];
  let total = 0;
  let failed = false;
  try {
    context = await requestContext();
    if (context) {
      let query = context.supabase.from("service_requests").select(
        "id,room_number,quantity,unit_price,total_amount,comment,status,created_at,updated_at,service:services(name)",
        { count: "exact" },
      );
      if (!context.staff) query = query.eq("user_id", context.userId);
      const result = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1).returns<ServiceRequest[]>();
      rows = result.data ?? [];
      total = result.count ?? 0;
      failed = !!result.error;
    }
  } catch { failed = true; }
  if (failed) return <section className="screen-state screen-state-error" aria-label="Ошибка загрузки заявок">
    <div><h2>Не удалось загрузить заявки</h2><p>Проверьте соединение и попробуйте ещё раз.</p></div>
    <a className="primary-action" href="/requests">Попробовать снова</a>
    <Link href="/account" className="secondary-action">Проверить аккаунт</Link>
  </section>;
  if (!context) redirect("/login");
  return <>
    <h1>{context.staff ? "Все заявки" : "Мои заявки"}</h1>
    <p>{context.staff ? "Заявки гостей отеля. Можно изменить статус и данные заказа." : "Здесь отображаются ваши сохранённые заявки."}</p>
    <Link href="/services/pillow" className="primary-action">Заказать подушку</Link>
    {!rows.length ? <section className="screen-state">
      <h2>{page === 1 ? "Заявок пока нет" : "На этой странице заявок нет"}</h2>
      <p>{page === 1 ? "Оформите услугу — она появится здесь." : "Вернитесь к началу списка."}</p>
      {page > 1 && <Link href="/requests" className="secondary-action">К началу списка</Link>}
    </section> : <div className="request-list">{rows.map(request => <RequestCard key={request.id} request={request} staff={context.staff} />)}</div>}
    <nav className="request-pagination" aria-label="Страницы заявок">
      {page > 1 && <Link href={`/requests?page=${page - 1}`} className="secondary-action">Назад</Link>}
      {page * pageSize < total && <Link href={`/requests?page=${page + 1}`} className="secondary-action">Далее</Link>}
    </nav>
    <a href={`/requests?page=${page}`} className="secondary-action">Обновить список</a>
  </>;
}

export default function RequestsPage({ searchParams }: { searchParams: Search }) {
  return <>
    <main className="home-page account-page">
      <Suspense fallback={<p role="status">Загружаем заявки…</p>}><Requests searchParams={searchParams} /></Suspense>
    </main>
    <BottomNavigation activeTab="requests" />
  </>;
}
