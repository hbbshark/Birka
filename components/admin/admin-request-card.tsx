"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import { changeRequestStatus } from "@/app/admin/actions";
import { getServiceDefinition } from "@/lib/service-order";
import type { ServiceRequest } from "@/lib/requests";
import { InfoCard } from "@/components/ui/info-card";

export type AdminRequest = ServiceRequest & { guest: { display_name: string } | null };

export function AdminRequestCard({ request, dateLabel }: { request: AdminRequest; dateLabel: string }) {
  const [result, action, pending] = useActionState(changeRequestStatus, {});
  const [chatNotice, setChatNotice] = useState(false);
  const definition = getServiceDefinition(request.service?.slug ?? "");
  const working = request.status !== "pending";
  if (result.savedId) return null;
  return <article className="admin-request-card" aria-label={`Заявка ${request.id.slice(0, 8)}`}>
    <p className="admin-request-guest">{request.room_number} · {request.guest?.display_name || "Гость"}</p>
    <h2>{request.service?.name ?? "Услуга отеля"}</h2>
    {(definition?.quantityLabel || request.comment || request.requested_time) && <div className="admin-request-details">
      {definition?.quantityLabel && <p>{definition.quantityLabel}: {request.quantity} {definition.unit}</p>}
      {request.requested_time && <p>Желаемое время: {request.requested_time.slice(0, 5)}</p>}
      {request.comment && <p className="request-comment">«{request.comment}»</p>}
    </div>}
    <p>{dateLabel} · № {request.id.slice(0, 8)}</p>
    <form action={action} aria-busy={pending} className="admin-request-actions">
      <input type="hidden" name="id" value={request.id} />
      <input type="hidden" name="version" value={request.updated_at} />
      <button className="primary-action" name="status" value={working ? "completed" : "in_progress"} disabled={pending}>{pending ? "Сохраняем…" : working ? "Выполнено" : "Взять в работу"}</button>
      {working && <button className="primary-action white-action" name="status" value="cancelled" disabled={pending}>Отменить</button>}
      {result.error && <div role="alert"><InfoCard title="Не удалось изменить статус" tone="danger">{result.error}</InfoCard></div>}
    </form>
    <button className="primary-action white-action admin-chat-action" type="button" onClick={() => setChatNotice(open => !open)} aria-expanded={chatNotice} disabled={pending}>
      <span className="admin-chat-icon"><Image src="/birka/admin-chat.svg" width={22.3465} height={21.4991} alt="" unoptimized /></span><span>Чат с гостем</span>
    </button>
    {chatNotice && <InfoCard title="Чат с гостем">Переписка пока не подключена.</InfoCard>}
  </article>;
}
