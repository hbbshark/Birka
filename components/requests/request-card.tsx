"use client";

import { useActionState, useState } from "react";
import { deleteServiceRequest, updateServiceRequest } from "@/app/requests/actions";
import { money, requestStatuses, type ServiceRequest } from "@/lib/requests";
import { getServiceDefinition } from "@/lib/service-order";
import { StatusBadge } from "@/components/ui/status-badge";

export function RequestCard({ request, staff }: { request: ServiceRequest; staff: boolean }) {
  const [update, updateAction, updating] = useActionState(updateServiceRequest, {});
  const [deletion, deleteAction, deleting] = useActionState(deleteServiceRequest, {});
  const [confirming, setConfirming] = useState(false);
  const definition = getServiceDefinition(request.service?.slug ?? "pillow");
  const priceLabel = request.pricing_pending ? "Стоимость уточняется" : Number(request.unit_price) === 0 ? "Без доплаты" : money(request.total_amount);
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
    <p className="request-card-descriptor">{request.quantity} {definition?.unit ?? "услуга"} · {priceLabel}{staff ? ` · Номер ${request.room_number}` : ""}</p>
    </summary>
    <div className="request-expanded">
    <p className="account-note">№ {request.id.slice(0, 8)} · {new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Moscow" }).format(new Date(request.created_at))}</p>
    <p>Номер {request.room_number} · {request.quantity} {definition?.unit ?? "услуга"}{!request.pricing_pending && Number(request.unit_price) > 0 && ` × ${money(request.unit_price)}`}</p>
    {request.requested_time && <p>Желаемое время: {request.requested_time.slice(0, 5)}</p>}
    <p><strong>Стоимость: {priceLabel}</strong></p>
    <p className="request-comment">{request.comment || "Без комментария"}</p>
    {update.notice && <p className="account-notice" role="status">{update.notice}</p>}
    {editable ? <>
      <details className="request-editor">
        <summary>Изменить заявку</summary>
        <form action={updateAction} aria-busy={updating} className="account-form">
          <input type="hidden" name="id" value={request.id} />
          <input type="hidden" name="version" value={request.updated_at} />
          {definition?.quantityLabel ? <div className="account-field"><label htmlFor={`quantity-${request.id}`}>{definition.quantityLabel}</label>
            <input id={`quantity-${request.id}`} key={`quantity-${request.updated_at}`} name="quantity" type="number" min={1} max={6} step={1} required defaultValue={request.quantity} disabled={busy} />
          </div>
          : <input type="hidden" name="quantity" value={1} />}
          {definition?.timeLabel && <div className="account-field"><label htmlFor={`time-${request.id}`}>{definition.timeLabel}</label><input id={`time-${request.id}`} key={`time-${request.updated_at}`} name="requested_time" type="time" required defaultValue={request.requested_time?.slice(0, 5)} disabled={busy} /></div>}
          <div className="account-field"><label htmlFor={`comment-${request.id}`}>{definition?.commentLabel ?? "Комментарий"}</label>
            <textarea id={`comment-${request.id}`} key={`comment-${request.updated_at}`} name="comment" required={definition?.requiredComment} maxLength={500} defaultValue={request.comment} disabled={busy} />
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
      {!confirming ? <button className="request-delete" type="button" disabled={busy} onClick={() => setConfirming(true)}>Удалить заявку</button> : <form action={deleteAction} aria-busy={deleting} className="account-form">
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
