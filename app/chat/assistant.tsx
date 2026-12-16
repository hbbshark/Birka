"use client";

import { useEffect, useRef, useState } from "react";
import { askAssistant } from "./actions";

const notices: Record<string,string> = {
  loading:"Помощник ищет ответ…",
  error:"Помощник недоступен. Попробуйте ещё раз или напишите сотруднику.",
  timeout:"Ответ занял больше 15 секунд. Попробуйте ещё раз.",
  limit:"Слишком много запросов. Попробуйте через минуту.",
  staff:"По вашей заявке отвечает сотрудник. Вернитесь в чат."
};

export function Assistant({demo,close}:{demo?:string;close:()=>void}) {
  const [body,setBody]=useState("");
  const [state,setState]=useState(demo??"");
  const [turns,setTurns]=useState<{question:string;answer?:string}[]>([]);
  const log=useRef<HTMLDivElement>(null);
  const busy=state==="loading";
  useEffect(()=>{
    if(log.current) log.current.scrollTop=log.current.scrollHeight;
  },[turns,state]);
  async function submit(question:string,retry=false){
    if(!question || busy || demo) return;
    setState("loading");
    setBody("");
    const previous=retry ? turns.slice(0,-1) : turns;
    setTurns([...previous,{question}]);
    try {
      const result=await askAssistant(question);
      if("text" in result && result.text) setTurns([...previous,{question,answer:result.text}]);
      setState(result.state);
    } catch {setState("error");}
  }
  return <>
    <div className="chat-log" role="log" aria-label="Помощник Birka" ref={log}>
      <div className="bubble hotel"><strong>Помощник Birka · ИИ</strong>
        <p>Подскажу цены и помогу выбрать услугу. Каждый вопрос обрабатывается отдельно внешней ИИ-моделью. Не указывайте личные данные.</p>
        <p>Сотрудник не видит эти сообщения. При выходе из помощника они исчезнут.</p>
      </div>
      {turns.map((turn,i)=><div className="assistant-turn" key={i}>
        <div className="bubble client mine">{turn.question}</div>
        {turn.answer && <div className="bubble hotel"><strong>Помощник Birka · ИИ</strong><p>{turn.answer}</p></div>}
      </div>)}
      {notices[state] && <p role={busy?"status":"alert"}>{notices[state]}</p>}
      {!demo && (state==="timeout" || state==="error") &&
        <button className="secondary-action" onClick={()=>submit(turns.at(-1)!.question,true)}>Повторить</button>}
    </div>
    <button className="assistant-switch" onClick={close}>Написать сотруднику</button>
    {!demo && <form className="composer" onSubmit={e=>{e.preventDefault();void submit(body.trim());}}>
      <input type="text" aria-label="Вопрос помощнику" maxLength={600} placeholder="Спросите об услугах"
        value={body} readOnly={busy} onChange={e=>setBody(e.target.value)}/>
      <button type="submit" disabled={!body.trim() || busy} aria-label="Спросить">↑</button>
    </form>}
  </>;
}
