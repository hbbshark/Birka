"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GlassSurface } from "@/components/ui/glass-surface";
import { HomeIcon } from "@/components/home/home-icon";

export function PillowForm() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const state = useSearchParams().get("state");
  const [quantity, setQuantity] = useState(1);
  const [comment, setComment] = useState("");
  const [validationError, setValidationError] = useState("");
  const success = state === "success";
  const error = validationError || (state === "error" ? "Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз." : "");

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.focus({ preventScroll: true });
    return () => { if (dialog?.open) dialog.close(); document.documentElement.style.overflow = previousOverflow; };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (quantity < 1) { setValidationError("Выберите хотя бы одну подушку."); return; }
    if (comment.trim().length > 500) { setValidationError("Комментарий должен быть не длиннее 500 символов."); return; }
    setValidationError("");
    router.replace("/services/pillow?state=success", { scroll: false });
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
        <p>Демонстрационный режим: заявка не отправлена в отель. В рабочей версии здесь появится подтверждение заказа.</p>
        <button className="primary-action" type="button" onClick={() => router.push("/services")}>Вернуться к услугам</button>
      </section> : <form className="service-form" onSubmit={submit}>
        <div className="quantity-row">
          <div><h2>Количество</h2><p className="muted-text">По тарифу отеля</p></div>
          <div className="quantity-control" role="group" aria-label="Количество подушек">
            <GlassSurface as="button" className="icon-button" type="button" aria-label="Уменьшить количество" disabled={quantity === 0} onClick={() => setQuantity(n => n - 1)}><HomeIcon name="minus" /></GlassSurface>
            <output className="quantity-value" aria-live="polite" aria-label="Выбранное количество">{quantity}</output>
            <GlassSurface as="button" className="icon-button" type="button" aria-label="Увеличить количество" disabled={quantity === 6} onClick={() => setQuantity(n => n + 1)}><HomeIcon name="plus" /></GlassSurface>
          </div>
        </div>
        <div className="quote"><div className="quote-total"><span>Стоимость</span><output aria-live="polite">{quantity * 100} ₽</output></div><p className="muted-text">Оплата производится при выселении</p></div>
        <div className="comment-field"><label htmlFor="pillow-comment">Комментарий</label><p id="comment-hint" className="muted-text">Необязательно</p><textarea id="pillow-comment" name="comment" placeholder="Например: нужна подушка помягче" value={comment} onChange={event => setComment(event.target.value)} maxLength={500} aria-describedby={error ? "comment-hint form-error" : "comment-hint"} /></div>
        <aside className="availability"><h2>Доступно с 8:00 до 22:00</h2><p className="muted-text">Время выполнения уточнит команда отеля. Следите за статусом</p></aside>
        {error && <p id="form-error" className="form-error" role="alert">{error}</p>}
        <button className="primary-action" type="submit">{state === "error" ? "Повторить отправку" : "Отправить заявку"}</button>
      </form>}
    </dialog>
  );
}
