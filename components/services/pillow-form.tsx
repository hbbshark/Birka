"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GlassSurface } from "@/components/ui/glass-surface";
import { HomeIcon } from "@/components/home/home-icon";
import { createServiceRequest } from "@/app/requests/actions";
import { money, validateRequest } from "@/lib/requests";

export function PillowForm({ unitPrice, demo }: { unitPrice: number; demo?: "success" | "error" }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [result, action, pending] = useActionState(createServiceRequest, {});
  const [quantity, setQuantity] = useState(1);
  const [comment, setComment] = useState("");
  const [validationError, setValidationError] = useState("");
  const success = demo === "success" || !!result.savedId;
  const error = validationError || result.error || (demo === "error" ? "Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз." : "");

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.focus({ preventScroll: true });
    return () => { if (dialog?.open) dialog.close(); document.documentElement.style.overflow = previousOverflow; };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    const invalid = validateRequest(String(quantity), comment);
    if (invalid) { event.preventDefault(); setValidationError(invalid); return; }
    setValidationError("");
    if (demo) {
      event.preventDefault();
      router.replace("/services/pillow?state=success", { scroll: false });
    }
  }

  return (
    <dialog ref={dialogRef} className="service-sheet" tabIndex={-1} aria-labelledby="pillow-title" onCancel={event => { event.preventDefault(); router.push("/services"); }}>
      <div className="sheet-grabber" aria-hidden="true" />
      <header className="sheet-header">
        <GlassSurface as="button" className="icon-button" type="button" aria-label="Закрыть оформление услуги" onClick={() => router.push("/services")}><HomeIcon name="close" /></GlassSurface>
        <h1 id="pillow-title">Дополнительная подушка</h1>
      </header>
      {success ? <section className="sheet-success" aria-label="Успех отправки">
        <h2>Заявка оформлена</h2>
        <p>{demo ? "Демонстрационный режим: заявка не сохранена. Этот экран показывает пример оформления." : "Заявка сохранена в вашем аккаунте. Следите за её статусом в разделе «Заявки»."}</p>
        {!demo && <Link className="primary-action" href="/requests">Мои заявки</Link>}
        <button className={demo ? "primary-action" : "secondary-action"} type="button" onClick={() => router.push("/services")}>Вернуться к услугам</button>
      </section> : <form className="service-form" action={action} onSubmit={submit} aria-busy={pending}>
        {demo && <p className="account-note">Демонстрация КТ-2: отправка не сохраняет заявку.</p>}
        <input type="hidden" name="quantity" value={quantity} />
        <div className="quantity-row">
          <div><h2>Количество</h2><p className="muted-text">По тарифу отеля</p></div>
          <div className="quantity-control" role="group" aria-label="Количество подушек">
            <GlassSurface as="button" className="icon-button" type="button" aria-label="Уменьшить количество" disabled={pending || quantity === 0} onClick={() => setQuantity(n => n - 1)}><HomeIcon name="minus" /></GlassSurface>
            <output className="quantity-value" aria-live="polite" aria-label="Выбранное количество">{quantity}</output>
            <GlassSurface as="button" className="icon-button" type="button" aria-label="Увеличить количество" disabled={pending || quantity === 6} onClick={() => setQuantity(n => n + 1)}><HomeIcon name="plus" /></GlassSurface>
          </div>
        </div>
        <div className="quote"><div className="quote-total"><span>Стоимость</span><output aria-live="polite">{money(quantity * unitPrice)}</output></div><p className="muted-text">Оплата производится при выселении. Итоговый тариф проверяется при сохранении.</p></div>
        <div className="comment-field"><label htmlFor="pillow-comment">Комментарий</label><p id="comment-hint" className="muted-text">Необязательно</p><textarea id="pillow-comment" name="comment" placeholder="Например: нужна подушка помягче" value={comment} onChange={event => setComment(event.target.value)} disabled={pending} maxLength={500} aria-describedby={error ? "comment-hint form-error" : "comment-hint"} /></div>
        <aside className="availability"><h2>Доступно с 8:00 до 22:00</h2><p className="muted-text">Время выполнения уточнит команда отеля. Следите за статусом</p></aside>
        {error && <p id="form-error" className="form-error" role="alert">{error}</p>}
        <button className="primary-action" type="submit" disabled={pending}>{pending ? "Отправляем…" : demo === "error" ? "Повторить отправку" : "Отправить заявку"}</button>
        {result.error && <Link href="/requests" className="secondary-action">Проверить мои заявки</Link>}
      </form>}
    </dialog>
  );
}
