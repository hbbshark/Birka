"use client";
import { roomFloor } from "@/lib/room";

import Link from "next/link";
import { useActionState } from "react";
import { BackHeader } from "@/components/ui/back-header";
import { HomeIcon } from "@/components/home/home-icon";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import type { Stay } from "@/lib/stays";
import { changeStay } from "./actions";

export function Bookings({ list, view }: { list: Stay[]; view: string }) {
  const [error, action, busy] = useActionState(changeStay, "");
  const archived = view === "archive";
  const visible = list.filter(b => (b.state === "archived") === archived)
    .sort((a,b) => Number(b.state === "active") - Number(a.state === "active"));
  const warning = error && <p role="alert">{error}</p>;
  if (view === "add") return <>
    <BackHeader href="/bookings" title="Добавить бронирование" />
    <div><h2>Все поездки под рукой</h2><p>Добавьте бронирование после подтверждения отелем</p></div>
    <form action={action} className="booking-form">
      <label>Номер бронирования<input name="code" placeholder="Введите номер вручную" inputMode="numeric" pattern="[0-9]+" required maxLength={20} /></label>
      {warning}
      <button className="primary-action" disabled={busy} name="operation" value="add">Найти бронирование</button>
    </form>
  </>;
  return <>
    <BackHeader href="/" title="Бронирования" />
    <Link href="/bookings?view=add" className="booking-add" aria-label="Добавить бронирование"><HomeIcon name="plus" /></Link>
    <nav className="status-tabs"><Link aria-current={!archived ? "page" : undefined} href="/bookings">Текущие</Link>
      <Link aria-current={archived ? "page" : undefined} href="/bookings?view=archive">Архивные</Link></nav>
    {warning}
    {!visible.length && <p>{archived ? "Архивных бронирований пока нет" : "Добавьте бронирование по номеру"}</p>}
    {visible.map(b => <article key={b.id} className={"booking-row " + b.state}>
      <span className="request-status">{{active:"Активное",upcoming:"Предстоящее",archived:"Архивное"}[b.state]}</span>
      <h2>{b.city}</h2><strong>{b.dates}</strong>
      <p>{b.address}<br />Номер {b.room_number} · {roomFloor(b.room_number,b.floor)} этаж · {b.guests} {b.guests === 1 ? "гость" : b.guests < 5 ? "гостя" : "гостей"}</p>
      {!archived && <details><summary aria-label={`Управление бронированием ${b.city}`}>···</summary>
        <form action={action} className="booking-form">
          <input type="hidden" name="code" value={b.code} />
          {b.state !== "active" && <button className="primary-action" name="operation" value="select" disabled={busy}>Сделать активным</button>}
          <button className="primary-action quiet-action" name="operation" value="remove" disabled={busy}
            onClick={e => { if (!confirm(`Убрать бронирование №${b.code} из списка? Его можно добавить снова по номеру.`)) e.preventDefault(); }}>Удалить бронирование</button>
        </form></details>}
    </article>)}
    <BottomNavigation />
  </>;
}
