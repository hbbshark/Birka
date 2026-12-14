"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { changeRequestStatus } from "@/app/admin/actions";
import { Summary, type AdminRequest } from "./summary";

type Props = { queue: AdminRequest[]; remaining: number; accepted: number; advance: () => void };

export function Intake({queue, remaining, accepted, advance}: Props) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(0);
  const pointer = useRef<{x:number; id:string; dx:number} | null>(null);
  const item = queue[0];
  useEffect(() => {
    if (window.parent === window) return;
    const notify = (open:boolean) => window.parent.postMessage({type:"birka:intake",open}, window.location.origin);
    notify(true);
    return () => notify(false);
  }, []);

  function accept() {
    if (busy || !item) return;
    setError("");
    setDrag(0);
    const form = new FormData();
    form.set("id",item.id);
    form.set("version",item.updated_at);
    form.set("status","in_progress");
    start(async () => {
      try {
        const [result] = await Promise.all([changeRequestStatus({},form), new Promise(resolve => setTimeout(resolve,250))]);
        if (result.savedId === item.id) advance();
        else setError(result.error ?? "Не удалось принять заявку");
      } catch { setError("Проверьте соединение и обновите список."); }
    });
  }

  if (!item) return <main className="staff-intake intake-success">
    <h1>Отлично!</h1>
    <Image src="/birka/inspected.png" alt="" width={368} height={368} />
    <Link href="/admin?tab=active" className="primary-action">К заявкам</Link>
  </main>;

  return <main className="staff-intake" aria-busy={busy}>
    <h1>Новые заявки</h1>
    <p>Смахни, чтобы принять</p>
    <div className="intake-deck">
      {queue.map((row,index) => <article key={row.id} aria-hidden={index !== 0}
        className={`intake-card depth-${index}${!index && busy ? " flying" : ""}`}
        style={!index && drag ? { transform:`translateX(${drag}px) rotate(${drag/24}deg)`, transition:"none" } : undefined}>
        <p className="muted-text">Новая заявка · {accepted+index+1} из {accepted+remaining}</p>
        <Summary item={row} intake />
        {!index && <button className="intake-accept" aria-label="Взять в работу" disabled={busy}
          onPointerDown={e=>{
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current={x:e.clientX,id:row.id,dx:0};
          }}
          onPointerMove={e=>{
            if (!pointer.current || !e.isPrimary) return;
            pointer.current.dx=e.clientX-pointer.current.x;
            setDrag(Math.max(-32,Math.min(pointer.current.dx,220)));
          }}
          onPointerCancel={()=>{pointer.current=null;setDrag(0);}}
          onPointerUp={e=>{
            const current=pointer.current;
            if (!current || !e.isPrimary) return;
            pointer.current=null;
            setDrag(0);
            if (current.id===item.id && (current.dx>=52 || Math.abs(current.dx)<6)) accept();
          }}
          onClick={e=>{if(e.detail===0) accept();}}
          onKeyDown={e=>{if(e.key==="ArrowRight") accept();}} />}
      </article>)}
    </div>
    {error && <p role="alert">{error}</p>}
  </main>;
}
