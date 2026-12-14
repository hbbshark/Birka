"use client";

import { useActionState, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GlassSurface } from "@/components/ui/glass-surface";
import { HomeIcon } from "@/components/home/home-icon";
import { submitServiceOrder } from "@/app/requests/create-order";
import { TimePicker } from "@/components/ui/time-picker";
import { money, type ServiceRequest, type RequestActionState } from "@/lib/requests";
import { InfoCard } from "@/components/ui/info-card";
import Image from "next/image";
import { getServiceDefinition, validateServiceDetails } from "@/lib/service-order";
import { ServiceSheet } from "./service-sheet";
import { LoadingSpinner } from "@/components/ui/loading-spinner";

export function ServiceOrderForm({ slug, unitPrice, pricingMode, demo, hasActiveRequest = false, receipt, editing, onClose, bookingId }: { bookingId?: string; editing?: ServiceRequest; onClose?: () => void; slug: string; unitPrice: number; pricingMode: "fixed" | "free" | "on_request"; demo?: "success" | "error"; hasActiveRequest?: boolean; receipt?: RequestActionState }) {
  const definition = getServiceDefinition(slug)!;
  const submission = useRef("");
  const router = useRouter();
  const [actionResult, action, pending] = useActionState(submitServiceOrder, {});
  const result = receipt ?? actionResult;
  const [quantity, setQuantity] = useState(editing?.quantity ?? 1);
  const [comment, setComment] = useState(editing?.comment ?? "");
  const [requestedTime, setRequestedTime] = useState(editing?.requested_time?.slice(0,5) ?? definition.initialTime ?? "");
  const [validationError, setValidationError] = useState("");
  const success = demo === "success" || !!result.savedId;
  const savedQuantity = result.savedQuantity ?? quantity;
  const savedPrice = result.savedUnitPrice ?? unitPrice;
  const savedTotal = result.savedTotal ?? savedQuantity * savedPrice;
  const unknownPrice = result.savedPricingPending ?? (pricingMode === "on_request");
  const totalLabel = unknownPrice ? "Уточняется" : pricingMode === "free" ? "Без доплаты" : money(savedTotal);
  const error = validationError || result.error || (demo === "error" ? "Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз." : "");

  function submit(event: FormEvent<HTMLFormElement>) {
    const invalid = validateServiceDetails(slug, String(quantity), comment, requestedTime);
    if (invalid) { event.preventDefault(); setValidationError(invalid); return; }
    setValidationError("");
    if (!editing && !demo) {
      submission.current ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
      const token = event.currentTarget.elements.namedItem("submission_key") as HTMLInputElement;
      token.value = submission.current;
    }
    if (demo) {
      event.preventDefault();
      router.replace("/services/pillow?state=success", { scroll: false });
    }
  }

  return (
    <ServiceSheet onClose={onClose} title={definition.title}>
      <div className="sheet-content">
      {pending && <div className="sheet-pending"><LoadingSpinner label="Отправляем заявку" /></div>}
      <div className={pending ? "sheet-content-hidden" : undefined} inert={pending || undefined}>
      {success ? <section className="sheet-success" aria-label="Успех отправки">
        <InfoCard title={demo ? "Пример подтверждения" : "Заявка отправлена"} tone="success">
          {demo ? "Демонстрационный режим: заявка не сохранена." : "Заявка сохранена в вашем аккаунте"}
        </InfoCard>
        <div className="success-quote">
          <div className="success-quote-card">
            <div className="success-quote-row"><div><strong>{definition.title}</strong><p>{definition.quantityLabel ? `${savedQuantity} ${definition.unit} × ${money(savedPrice)}` : "1 услуга"}</p>{(result.savedTime || requestedTime) && <p>Желаемое время: {result.savedTime?.slice(0, 5) ?? requestedTime}</p>}</div><strong>{totalLabel}</strong></div>
            <div className="success-quote-divider"><Image src="/birka/quote-divider.svg" width={321} height={1} alt="" unoptimized /></div>
            <div className="success-quote-row"><strong>Итого</strong><strong>{totalLabel}</strong></div>
          </div>
          {pricingMode !== "free" && <p>Оплата производится при выселении</p>}
        </div>
        <p className="muted-text">Статус и время выполнения появятся в разделе «Мои заявки»</p>
        <Link className="primary-action" href={demo ? "/services" : `/requests/${result.savedId}`}>{demo ? "Вернуться к услугам" : "Посмотреть статус"}</Link>
      </section> : <form className="service-form" action={action} onSubmit={submit} aria-busy={pending}>
        {demo && <p className="account-note">Демонстрация КТ-2: отправка не сохраняет заявку.</p>}
        {hasActiveRequest && <aside role="status" className="repeat-warning"><InfoCard title="Хотите отправить заявку повторно?" tone="danger">Видим, что у вас уже есть такая заявка. Её статус можно отследить в разделе «Мои заявки»</InfoCard></aside>}
        {bookingId && <input type="hidden" name="booking_id" value={bookingId} />}
        <input type="hidden" name="submission_key" defaultValue="" />
        {editing && <><input type="hidden" name="intent" value="edit" /><input type="hidden" name="id" value={editing.id} /><input type="hidden" name="version" value={editing.updated_at} /></>}
        <input type="hidden" name="service_slug" value={slug} />
        <input type="hidden" name="quantity" value={quantity} />
        {definition.timeLabel && <TimePicker label={definition.timeLabel} value={requestedTime} onChange={setRequestedTime} disabled={pending} />}
        {definition.quantityLabel && <>
        <div className="quantity-row">
          <div><h2>{definition.quantityLabel}</h2><p className="muted-text">{money(unitPrice)}/{definition.unit}</p></div>
          <div className="quantity-control" role="group" aria-label={definition.quantityLabel}>
            <GlassSurface as="button" className="icon-button" type="button" aria-label="Уменьшить количество" disabled={pending || quantity <= 1} onClick={() => setQuantity(n => Math.max(1, n - 1))}><HomeIcon name="minus" /></GlassSurface>
            <output className="quantity-value" aria-live="polite" aria-label="Выбранное количество">{quantity}</output>
            <GlassSurface as="button" className="icon-button" type="button" aria-label="Увеличить количество" disabled={pending || quantity >= 9} onClick={() => setQuantity(n => Math.min(9, n + 1))}><HomeIcon name="plus" /></GlassSurface>
          </div>
        </div>
        </>}
        {pricingMode !== "free" && (pricingMode === "on_request" ? <InfoCard title="Платная услуга">Стоимость уточнит команда отеля, оплата производится при выселении</InfoCard> : <div className="quote"><div className="quote-total"><span>Стоимость</span><output aria-live="polite">{money(quantity * unitPrice)}</output></div><p className="muted-text">Оплата производится при выселении</p></div>)}
        <div className="comment-field"><div className="comment-label"><label htmlFor="pillow-comment">{definition.commentLabel}</label>{!definition.requiredComment && <p id="comment-hint" className="muted-text">Необязательно</p>}</div><textarea id="pillow-comment" name="comment" placeholder={definition.placeholder} required={definition.requiredComment} value={comment} onChange={event => setComment(event.target.value)} disabled={pending} maxLength={500} aria-describedby={[!definition.requiredComment && "comment-hint", error && "form-error"].filter(Boolean).join(" ") || undefined} /></div>
        {definition.availability && <aside className="availability"><h2>Доступно с 8:00 до 22:00</h2><p className="muted-text">Время выполнения уточнит команда отеля. Следите за статусом</p></aside>}
        {error && <div id="form-error" role="alert"><InfoCard title="Не удалось отправить заявку" tone="danger">{error}</InfoCard></div>}
        <button className="primary-action" type="submit" disabled={pending}>{pending ? "Отправляем…" : editing ? "Сохранить изменения" : demo === "error" ? "Повторить отправку" : "Отправить заявку"}</button>
        {result.error && <Link href="/requests" className="secondary-action">Проверить мои заявки</Link>}
      </form>}
      </div>
      </div>
    </ServiceSheet>
  );
}
