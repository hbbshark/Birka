"use client";

import { useActionState, useState } from "react";
import { deleteServiceRequest, updateServiceRequest } from "@/app/requests/actions";
import { money, requestStatuses, type ServiceRequest } from "@/lib/requests";
import { StatusBadge } from "@/components/ui/status-badge";

export function RequestCard({ request, staff }: { request: ServiceRequest; staff: boolean }) {
  const [update, updateAction, updating] = useActionState(updateServiceRequest, {});
  const [deletion, deleteAction, deleting] = useActionState(deleteServiceRequest, {});
  const [confirming, setConfirming] = useState(false);
  const editable = staff || request.status === "pending";
  const busy = updating || deleting;
  if (deletion.savedId) return <p role="status">Заявка удалена.</p>;

  return <article className="request-card" aria-label={`Заявка ${request.id.slice(0, 8)}`}>
    <details className="request-disclosure">
    <summary aria-label={`Открыть заявку ${request.service?.name ?? "Услуга отеля"}`}>
    <div className="request-card-heading">
      <h2>{request.service?.name ?? "Услуга отеля"}</h2>
      <StatusBadge status={request.status} />
    </div>
    <p className="request-card-descriptor">{request.quantity} шт. · {money(request.total_amount)}{staff ? ` · Номер ${request.room_number}` : ""}</p>
    </summary>
    <div className="request-expanded">
    <p className="account-note">№ {request.id.slice(0, 8)} · {new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Moscow" }).format(new Date(request.created_at))}</p>
    <p>Номер {request.room_number} · {request.quantity} шт. × {money(request.unit_price)}</p>
    <p><strong>Стоимость: {money(request.total_amount)}</strong></p>
    <p className="request-comment">{request.comment || "Без комментария"}</p>
    {update.notice && <p className="account-notice" role="status">{update.notice}</p>}
    {editable ? <>
      <details className="request-editor">
        <summary>Изменить заявку</summary>
        <form action={updateAction} className="account-form">
          <input type="hidden" name="id" value={request.id} />
          <input type="hidden" name="version" value={request.updated_at} />
          <div className="account-field"><label htmlFor={`quantity-${request.id}`}>Количество</label>
            <input id={`quantity-${request.id}`} key={`quantity-${request.updated_at}`} name="quantity" type="number" min={1} max={6} step={1} required defaultValue={request.quantity} disabled={busy} />
          </div>
          <div className="account-field"><label htmlFor={`comment-${request.id}`}>Комментарий</label>
            <textarea id={`comment-${request.id}`} key={`comment-${request.updated_at}`} name="comment" maxLength={500} defaultValue={request.comment} disabled={busy} />
          </div>
          {staff && <div className="account-field"><label htmlFor={`status-${request.id}`}>Статус</label>
            <select id={`status-${request.id}`} key={`status-${request.updated_at}`} name="status" defaultValue={request.status} disabled={busy}>
              {Object.entries(requestStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>}
          {update.error && <p className="account-error" role="alert">{update.error}</p>}
          <button className="primary-action" disabled={busy}>{updating ? "Сохраняем…" : "Сохранить изменения"}</button>
        </form>
      </details>
      {!confirming ? <button className="request-delete" type="button" disabled={busy} onClick={() => setConfirming(true)}>Удалить заявку</button> : <form action={deleteAction} className="account-form">
        <input type="hidden" name="id" value={request.id} />
        <input type="hidden" name="version" value={request.updated_at} />
        <input type="hidden" name="confirm" value="delete" />
        <p>Удалить эту заявку? Восстановить её будет нельзя.</p>
        <button className="primary-action" disabled={busy}>{deleting ? "Удаляем…" : "Да, удалить"}</button>
        <button className="secondary-action" type="button" disabled={busy} onClick={() => setConfirming(false)}>Оставить заявку</button>
      </form>}
      {deletion.error && <p className="account-error" role="alert">{deletion.error}</p>}
    </> : <p className="account-note">Заявка уже принята в работу. Для изменений обратитесь к сотруднику.</p>}
    </div></details>
  </article>;
}
