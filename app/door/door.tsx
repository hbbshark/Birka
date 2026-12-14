"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { BackHeader } from "@/components/ui/back-header";
import { changeStay } from "@/app/bookings/actions";
import type { Stay } from "@/lib/stays";
import { Inspection } from "./inspection";

export function Door({stay}: {stay: Stay}) {
  const [result, enter, busy] = useActionState(changeStay, "");
  const [mode, setMode] = useState<"welcome"|"inspect"|"done">("welcome");
  const [first] = useState(!stay.entered);
  if (result !== "entered") return <main className="catalog-page guest-detail">
    <BackHeader href="/" title="Открытие двери" />
    <h2>Номер {stay.room_number}</h2>
    <p className="muted-text">Демонстрационный режим. Замок NFC не подключён, дверь останется закрытой.</p>
    {result && <p role="alert">{result}</p>}
    <form className="guest-actions" action={enter}>
      <input type="hidden" name="code" value={stay.code} />
      <button className="primary-action" disabled={busy} name="operation" value="enter">Показать вход в номер</button>
    </form>
  </main>;
  if (mode === "inspect") return <Inspection id={stay.id} back={() => setMode("welcome")} finish={() => setMode("done")} />;
  const done = mode === "done";
  return <main className="catalog-page guest-detail room-welcome">
    <Image width={330} height={330} src={done ? "/birka/inspected.png" : "/birka/welcome.png"} alt="" />
    <section><h1>{done ? "Осмотрелись — можно отдыхать" : "Добро пожаловать в номер"}</h1>
      <p>{done ? "Спасибо, что поделились впечатлениями. Если понадобится помощь, команда отеля рядом." :
        first ? "Устраивайтесь удобнее. Осмотритесь — мы рядом, если понадобится помощь." : "Устраивайтесь удобнее. Всё для проживания — в Birka."}</p></section>
    <div className="guest-actions">
      {done ? <Link className="primary-action" href="/">К отдыху</Link> : <>
        <Link className="primary-action quiet-action" href="/">На главную</Link>
        {first ? <button className="primary-action" onClick={() => setMode("inspect")}>Осмотреть номер</button>
          : <Link className="primary-action" href="/services">К услугам отеля</Link>}
      </>}
    </div>
  </main>;
}
