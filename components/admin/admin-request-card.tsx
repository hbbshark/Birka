"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { changeRequestStatus } from "@/app/admin/actions";
import { HomeIcon } from "@/components/home/home-icon";
import { InfoCard } from "@/components/ui/info-card";
import { Summary, type AdminRequest } from './summary';
export type { AdminRequest } from './summary';
import { AdminHeader } from "./admin-header";
import { Intake } from "./intake";

function AdminRequestCard({ item }: {item: AdminRequest}) {
  const [result, action, busy] = useActionState(changeRequestStatus, {});
  const [chat, setChat] = useState(false);
  const paused = item.status === "paused";
  const actions = [
    ["cancelled","Отменить","cancel"],
    paused ? ["in_progress","Возобновить","play"] : ["paused","Приостановить","pause"],
    ["completed","Выполнено","done"],
  ];
  return <article className="admin-request-card" aria-label={`Заявка №${item.request_number ?? item.id.slice(0,8)}`}>
    <Summary item={item} />
    {(paused || item.status === "in_progress") && <form action={action} aria-busy={busy}>
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="version" value={item.updated_at} />
      {actions.map(([value,label,icon]) => <button key={value} aria-label={label} title={label} disabled={busy} name="status" value={value}>
        <Image src={`/birka/admin-${icon}.svg`} alt="" width={24} height={24} unoptimized />
      </button>)}
    </form>}
    {result.error && <p role="alert">{result.error}</p>}
    <button className="staff-chat" aria-expanded={chat} onClick={() => setChat(!chat)}>Чат по заявке<HomeIcon name="chevron-right" /></button>
    {chat && <p className="muted-text">Переписка пока не подключена.</p>}
  </article>;
}

type FeedProps = { queue: AdminRequest[]; remaining: number; entry: boolean; rows: AdminRequest[]; archive: boolean; page: number; more: boolean };

export function AdminFeed({queue, remaining, entry, rows, archive, page, more}: FeedProps) {
  const [accepted, setAccepted] = useState(0);
  const href = (n: number) => `/admin?tab=${archive ? "completed" : "active"}&page=${n}`;
  if (entry && (queue.length || accepted)) return <Intake queue={queue} remaining={remaining} accepted={accepted} advance={() => setAccepted(n=>n+1)} />;
  return <main className="catalog-page admin-page guest-list staff-feed">
    <AdminHeader />
    <nav className="status-tabs" aria-label="Разделы заявок администратора">
      <Link href="/admin?tab=active" aria-current={!archive ? "page" : undefined}>Активные</Link>
      <Link href="/admin?tab=completed" aria-current={archive ? "page" : undefined}>Завершённые</Link>
    </nav>
    {remaining > 0 && <Link className="primary-action" href="/admin">Новые заявки · {remaining}</Link>}
    {rows.map(item => <AdminRequestCard key={item.id + item.updated_at} item={item} />)}
    {!rows.length && (
      <InfoCard title={archive ? "Здесь отображаются выполненные заявки" : "Здесь появятся активные заявки"}>
        {archive
          ? "После завершения предоставления услуги её статус сохранится здесь."
          : "Как только новая заявка будет принята в работу, она появится здесь"}
      </InfoCard>
    )}
    <nav className="request-pagination">
      {page > 1 && <Link href={href(page-1)}>Назад</Link>}
      {more && <Link href={href(page+1)}>Далее</Link>}
    </nav>
  </main>;
}
