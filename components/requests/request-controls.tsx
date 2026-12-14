"use client";

import { useActionState, useState } from "react";
import { removeGuestOrder } from "@/app/requests/create-order";
import type { ServiceRequest } from "@/lib/requests";
import { ServiceOrderForm } from "@/components/services/service-order-form";

export function RequestControls({ request }: { request: ServiceRequest }) {
  const [editing, setEditing] = useState(false);
  const [result, remove, busy] = useActionState(removeGuestOrder, {});
  return <div className="guest-actions">
    {result.error && <p role="alert">{result.error}</p>}
    <button className="primary-action" disabled={busy} onClick={() => setEditing(true)}>Изменить детали</button>
    <form action={remove} aria-busy={busy} onSubmit={event => {
      if (!window.confirm("Удалить заявку? Это действие нельзя отменить.")) event.preventDefault();
    }}>
      <input type="hidden" name="id" value={request.id} />
      <input type="hidden" name="version" value={request.updated_at} />
      <input type="hidden" name="confirm" value="delete" />
      <button className="primary-action quiet-action" disabled={busy}>{busy ? "Удаляем…" : "Удалить заявку"}</button>
    </form>
    {editing && <ServiceOrderForm slug={request.service!.slug!} editing={request} onClose={() => setEditing(false)}
      unitPrice={Number(request.unit_price)} pricingMode={request.pricing_pending ? "on_request" : Number(request.unit_price) ? "fixed" : "free"} />}
  </div>;
}
