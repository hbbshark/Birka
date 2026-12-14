import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { money, validRequestId, type ServiceRequest } from "@/lib/requests";
import { RequestHeader, expectedTime, hotelDate } from "@/components/requests/request-card";
import { RequestControls } from "@/components/requests/request-controls";
import { RequestsRefresh } from "@/components/requests/requests-refresh";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { BackHeader } from "@/components/ui/back-header";
import { getServiceDefinition } from "@/lib/service-order";

function RequestDetails({ request }: { request: ServiceRequest }) {
  const { today, day, time } = hotelDate(request.created_at);
  return <dl className="request-details">
    <div><dt>Оформлена</dt><dd>{today ? "Сегодня" : day}, {time}</dd></div>
    <div><dt>Ожидаем до</dt><dd>{expectedTime(request)}</dd></div>
    <div><dt>Количество</dt><dd>{request.quantity}</dd></div>
    <div><dt>Номер гостя</dt><dd>{request.room_number}</dd></div>
    <div><dt>Стоимость</dt><dd>{request.pricing_pending ? "Уточняется" : Number(request.total_amount) === 0 ? "Без доплаты" : money(request.total_amount)}</dd></div>
    {(request.pricing_pending || Number(request.total_amount) > 0) && <div className="payment-note"><dt>Оплата при выселении</dt><dd /></div>}
  </dl>;
}

function RequestComment({ comment }: { comment: string }) {
  return <section className="guest-comment"><h2>Комментарий</h2>
    <p className={comment?.trim() ? "request-comment" : "request-comment muted-text"}>{comment?.trim() || "Без комментария"}</p>
  </section>;
}

async function Details({params, searchParams}: PageProps<"/requests/[id]">) {
  const { id } = await params;
  if (!validRequestId(id)) notFound();
  const context = await requestContext();
  if (!context) redirect("/login");
  if (context.staff) redirect("/admin");
  const { data: row, error } = await context.supabase.from("service_requests")
    .select("*,service:services(name,slug)").eq("user_id", context.userId).eq("id", id).maybeSingle<ServiceRequest>();
  if (error) return <><BackHeader href="/requests" title="Заявка" /><p role="alert">Не удалось загрузить заявку. Попробуйте ещё раз.</p></>;
  if (!row) notFound();
  const { tab, page } = await searchParams;
  const archived = tab === "completed" || (!tab && ["completed","cancelled"].includes(row.status));
  const back = "/requests?tab=" + (archived ? "completed" : "active") + "&page=" + (typeof page === "string" && /^[1-9]\d{0,4}$/.test(page) ? page : 1);
  return <>
    <RequestsRefresh />
    <BackHeader href={back} title={`Заявка №${row.request_number ?? id.slice(0,8)}`} />
    <RequestHeader request={row} />
    <RequestDetails request={row} />
    <RequestComment comment={row.comment} />
    {row.status === "pending" && getServiceDefinition(row.service?.slug ?? "") && <RequestControls key={row.updated_at} request={row} />}
  </>;
}

export default function Page(props: PageProps<"/requests/[id]">) {
  return <main className="catalog-page guest-detail">
    <Suspense fallback={<LoadingSpinner label="Загружаем заявку" />}><Details {...props} /></Suspense>
  </main>;
}
