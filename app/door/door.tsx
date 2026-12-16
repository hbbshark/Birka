"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useEffectEvent, useRef, useState } from "react";
import { HomeIcon } from "@/components/home/home-icon";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { changeStay } from "@/app/bookings/actions";
import type { Stay } from "@/lib/stays";
import { Inspection } from "./inspection";

type Screen = "scan" | "timeout" | "code" | "welcome" | "inspect" | "done";

function Scanner({ open, showCode, busy }: {
  open: () => void;
  showCode: (timeout: boolean) => void;
  busy: boolean;
}) {
  const timer = useRef<number | null>(null);
  const expired = useRef(false);
  const onTimeout = useEffectEvent(() => showCode(true));

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      expired.current = true;
      if (timer.current === null) onTimeout();
    }, 5000);
    return () => {
      clearTimeout(timeout);
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  function hold() {
    if (busy || timer.current !== null) return;
    timer.current = window.setTimeout(open, 1500);
  }

  function cancel() {
    if (timer.current === null || busy) return;
    clearTimeout(timer.current);
    timer.current = null;
    if (expired.current) showCode(true);
  }

  return <main className="door-scan" aria-busy={busy}>
    <button className="door-sensor" aria-describedby="scan-help" disabled={busy}
      onContextMenu={event => event.preventDefault()}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        hold();
      }}
      onLostPointerCapture={event => { if (event.isPrimary) cancel(); }}
      onPointerCancel={cancel} onBlur={cancel}
      onKeyDown={event => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) hold();
        }
      }}
      onKeyUp={event => { if (event.key === " " || event.key === "Enter") cancel(); }}>
      <span>{busy ? "Открываем дверь…" : <>Поднесите телефон<br/>к замку на двери</>}</span>
    </button>
    <span id="scan-help" hidden>Для демонстрации удерживайте 1,5 секунды</span>
    <button className="primary-action quiet-action" disabled={busy} onClick={() => showCode(false)}>Показать код</button>
  </main>;
}

export function Door({stay, demoCode}: {stay: Stay; demoCode: string}) {
  const [mode, setMode] = useState<Screen>("scan");
  const [first] = useState(!stay.entered);
  const [result, enter, busy] = useActionState(async (previous: string, data: FormData) => {
    const response = await changeStay(previous, data);
    setMode(response === "entered" ? "welcome" : "code");
    return response;
  }, "");

  const lightStatus = mode === "scan" || mode === "welcome" || mode === "done";
  useEffect(() => {
    if (!lightStatus) return;
    const notify = (open: boolean) => window.parent.postMessage({type:"birka:intake",open, lightBar:open && mode === "scan"}, location.origin);
    const reset = () => notify(false);
    notify(true);
    window.addEventListener("pagehide", reset);
    return () => { reset(); window.removeEventListener("pagehide", reset); };
  }, [lightStatus, mode]);

  function open() {
    if (busy) return;
    const data = new FormData();
    data.set("operation", "enter");
    data.set("code", stay.code);
    startTransition(() => enter(data));
  }

  if (mode === "scan") return <Scanner busy={busy} open={open}
    showCode={timeout => setMode(timeout ? "timeout" : "code")} />;

  if (mode === "code" || mode === "timeout") return <>
    <main className="catalog-page door-code">
      <header className="catalog-header back-header">
        <button disabled={busy} className="door-retry" aria-label="Назад" onClick={() => setMode("scan")}>
          <HomeIcon name="chevron-right" />
        </button>
        <h1>Открытие двери</h1>
      </header>
      {mode === "timeout" && <div role="alert">
        <strong>Замок не найден</strong>
        <p>Попробуйте ещё раз или введите код ниже</p>
      </div>}
      {result && <div role="alert">{result}</div>}
      <button className="door-digits" disabled={busy} aria-label={`Открыть номер по демо-коду ${demoCode.split("").join(" ")}`} onClick={open}>
        {demoCode.split("").map((digit, index) => <span key={index}>{digit}</span>)}
      </button>
      <p>{busy ? "Открываем дверь…" : <>Не получается открыть дверь?<br/>Свяжитесь с поддержкой отеля</>}</p>
      <Link href="/chat" className="primary-action quiet-action"><HomeIcon name="chat" />Обратиться в поддержку</Link>
    </main>
    <BottomNavigation />
  </>;
  if (mode === "inspect") return <Inspection id={stay.id} back={() => setMode("welcome")} finish={() => setMode("done")} />;
  const done = mode === "done";
  return <main className="catalog-page guest-detail room-welcome">
    <Image width={330} height={330} src={done ? "/birka/inspected.png" : "/birka/welcome.png"} alt="" />
    <section><h1>{done ? "Осмотрелись — можно отдыхать" : "Добро пожаловать в номер"}</h1>
      <p>{done ? "Спасибо, что поделились впечатлениями. Если понадобится помощь, команда отеля рядом." :
        first ? "Устраивайтесь удобнее. Осмотритесь — мы рядом, если понадобится помощь." : <>Устраивайтесь удобнее.<br/>Всё для проживания — в Birka.</>}</p></section>
    <div className="guest-actions">
      {done ? <Link className="primary-action" href="/">К отдыху</Link> : <>
        <Link className="primary-action quiet-action" href="/">На главную</Link>
        {first ? <button className="primary-action" onClick={() => setMode("inspect")}>Осмотреть номер</button>
          : <Link className="primary-action" href="/services">К услугам отеля</Link>}
      </>}
    </div>
  </main>;
}
