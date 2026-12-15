"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { activateFirstStay, prepareFirstStay } from "@/app/bookings/welcome-actions";
import type { Stay } from "@/lib/stays";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { InfoCard } from "@/components/ui/info-card";
import { RequestsRefresh } from "@/components/requests/requests-refresh";
import { StayCard } from "./stay-card";
import "./first-stay.css";

export function FindStay({children}:{children:ReactNode}) {
  const router = useRouter();
  const [result,setResult] = useState("");
  useEffect(() => {
    let live = true;
    prepareFirstStay().then(status => {
      if (!live) return;
      if (status === "ready") router.refresh();
      else setResult(status);
    }).catch(() => { if (live) setResult("error"); });
    return () => { live = false; };
  },[router]);
  if (!result) return <LoadingSpinner label="Ищем бронирование"/>;
  if (result === "existing") return <><RequestsRefresh/>{children}</>;
  return <main className="home-page">
    <InfoCard title={result === "full" ? "Свободных номеров пока нет" : "Не удалось найти бронирование"}>Попробуйте ещё раз позже.</InfoCard>
    <button className="primary-action" onClick={()=>location.reload()}>Попробовать снова</button>
    <Link className="secondary-action" href="/account">Профиль</Link>
  </main>;
}

export function FirstStay({stay,children,replay=false}:{stay:Stay;children:ReactNode;replay?:boolean}) {
  const [done,setDone] = useState(false);
  const [busy,setBusy] = useState(false);
  const [failed,setFailed] = useState(false);
  const start = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(()=>{
    if (done || window.parent === window) return;
    const notify = (open:boolean) => window.parent.postMessage({type:"birka:intake",open},location.origin);
    notify(true);
    return ()=>notify(false);
  },[done]);

  async function proceed() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    if (!replay && !await activateFirstStay(stay.code).catch(()=>false)) {
      setBusy(false);
      setFailed(true);
      return;
    }
    const intro = start.current?.closest("main");
    const from = start.current?.getBoundingClientRect();
    const card = home.current?.querySelector<HTMLElement>(".stay-card");
    if (!card || !intro || !from || !home.current) return location.reload();
    // Take the introductory screen out of flow before measuring the destination.
    intro.style.top = intro.getBoundingClientRect().top + "px";
    intro.classList.add("leaving");
    home.current.hidden = false;
    window.scrollTo({top:0,behavior:"instant"});
    const to = card.getBoundingClientRect();
    if (card.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timing = {duration:1050,easing:"cubic-bezier(.42,0,.24,1)"};
      const theme = getComputedStyle(card);
      const orange = theme.backgroundColor;
      const canvas = theme.getPropertyValue("--color-canvas");
      intro.animate([{opacity:1},{opacity:0}],{duration:540,fill:"forwards"});
      const move = card.animate([
        {transform:"translateY("+(from.top-to.top)+"px) rotate(-1.6deg)",height:from.height+"px",boxShadow:"0 8px 20px #24211f0f"},
        {transform:"none",height:to.height+"px",boxShadow:"none"}
      ],timing);
      const recolor = {delay:340,duration:450,fill:"backwards" as const,easing:"ease-in-out"};
      card.animate([{backgroundColor:canvas,color:orange},{backgroundColor:orange,color:theme.color}],recolor);
      card.querySelector(".floor-tag")?.animate([{color:orange},{color:"var(--color-ink)"}],recolor);
      for (const element of home.current.querySelectorAll(".home-page > :not(.stay-card), .door-link, .bottom-navigation")) {
        element.animate([{opacity:0},{opacity:1}],{delay:700,duration:350,fill:"backwards"});
      }
      await move.finished.catch(()=>{});
    }
    setDone(true);
    if (!replay) router.refresh();
  }
  return <>
    {!done && <main className="first-stay">
      <h1>Нашли<br/>бронирование<br/>на ваше имя</h1>
      <p>Сделаем его активным, чтобы услуги<br/>и помощь отеля были под рукой?</p>
      <div ref={start} className="found-stay">
        <StayCard intro stay={stay} profileRoom={stay.room_number}/>
      </div>
      <div className="first-actions">
        {failed && <p role="alert">Не удалось активировать бронь. Попробуйте ещё раз.</p>}
        <button className="primary-action" onClick={proceed} disabled={busy}>{busy ? "Активируем…" : "Продолжить"}</button>
        <Link className="booking-link" prefetch={false} href="/bookings/manual">Добавить вручную</Link>
      </div>
    </main>}
    <div ref={home} hidden={!done}>{done && <RequestsRefresh/>}{children}</div>
  </>;
}
