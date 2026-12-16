"use client";

import Image from "next/image";
import { useState,useRef,useEffect,useCallback } from "react";
import { messages,send,type Thread,type Message } from "./actions";
import { Assistant } from "./assistant";

async function compress(file:File) {
  if (file.size>15000000) throw Error();
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement("canvas");
  try {
    for(const size of [1200,850,600,400]){
      const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext("2d")!.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const jpeg=canvas.toDataURL("image/jpeg",.76);
      if(jpeg.length<=250000) return jpeg;
    }
    throw Error();
  } finally { bitmap.close(); }
}

const date=(value:string)=>new Date(value).toLocaleDateString("ru",{timeZone:"Europe/Moscow"});
const clock=(value:string)=>new Date(value).toLocaleTimeString("ru",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"});

export function Conversation({thread,enabled,demo}:{thread:Thread;enabled:boolean;demo?:string}) {
  const [assistant,setAssistant]=useState(!!demo);
  const [ready,setReady]=useState(false);
  const [rows,setRows]=useState<Message[]>([]);
  const [more,setMore]=useState(false);
  const [body,setBody]=useState("");
  const [photo,setPhoto]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [offline,setOffline]=useState(false);
  const latest=useRef(0);
  const log=useRef<HTMLDivElement>(null);
  const stick=useRef(true);
  const refresh=useCallback(async()=>{
    const cursor=latest.current;
    const batch=await messages(thread,cursor).catch(()=>null);
    if(cursor!==latest.current) return;
    setOffline(!batch);
    if(batch) setReady(true);
    if(!batch?.length) return;
    if(cursor && batch.some(row=>row.from_staff || row.order)) setAssistant(false);
    if(!cursor) setMore(batch.length===25);
    latest.current=batch[batch.length-1].id;
    setRows(old=>old.concat(batch));
  },[thread]);
  useEffect(()=>{
    let stopped=false;
    let timer:ReturnType<typeof setTimeout>;
    async function poll(){
      if(!document.hidden) await refresh();
      if(!stopped) timer=setTimeout(poll,5000);
    }
    void poll();
    return ()=>{stopped=true;clearTimeout(timer);};
  },[refresh]);
  useEffect(()=>{
    if(stick.current && log.current) log.current.scrollTop=log.current.scrollHeight;
  },[rows,photo,assistant]);

  const status=rows.at(-1)?.order?.status;
  const available=enabled && ready && !offline && !["pending","in_progress","paused"].includes(status??"");
  if(assistant && !thread.staff && (demo || available))
    return <Assistant demo={demo} close={()=>setAssistant(false)}/>;

  return <>
    <div className="chat-log" ref={log} role="log" aria-label="Сообщения" onScroll={e=>{
      const el=e.currentTarget;
      stick.current=el.scrollHeight-el.scrollTop-el.clientHeight<48;
    }}>
      {!thread.staff && <div className="greeting">
        <Image src="/birka/chat-avatar.png" alt="Birka" width={46} height={46} unoptimized/>
        <p>Добрый день, вас приветствует команда Birka. Сообщите о Вашей проблеме или задайте вопрос,<br/>при необходимости приложите фотографии</p>
      </div>}
      {more && <button disabled={busy} onClick={async()=>{
        setBusy(true);
        const batch=await messages(thread,0,rows[0].id).catch(()=>null);
        setBusy(false);
        if(!batch) return setError("Не удалось загрузить историю");
        stick.current=false;
        setMore(batch.length===25);
        setRows(old=>batch.concat(old));
      }}>Предыдущие сообщения</button>}
      {rows.map((row,i)=>{
        const day=date(row.created_at);
        return <div key={row.id}>
          {(!i||day!==date(rows[i-1].created_at)) && <p className="chat-day">{day===date(new Date().toISOString())?"Сегодня":day}</p>}
          <div className={"bubble "+(row.from_staff?"hotel ":"client ")+(row.from_staff===thread.staff?"mine":"incoming")}>
            {!thread.staff && row.order && <strong>{row.order.service.name}</strong>}
            {row.photo && <a href={row.photo} download="birka.jpg"><Image alt="Вложение" src={row.photo} width={250} height={160} unoptimized/></a>}
            {row.body && <p>{row.body}</p>}<time dateTime={row.created_at}>{clock(row.created_at)}</time>
          </div>
        </div>;
      })}
    </div>
    {offline && <p role="status">Чат недоступен. Пробуем подключиться…</p>}
    {error && <p role="alert">{error}</p>}
    {available && !photo && !body && !busy &&
      <button className="assistant-switch" onClick={()=>setAssistant(true)}>Спросить ИИ-помощника</button>}
    <form className="composer" onSubmit={async e=>{
      e.preventDefault();
      if(busy||(!body.trim()&&!photo)) return;
      setBusy(true);setError("");
      const ok=await send(thread,body,photo).catch(()=>false);
      if(ok){
        setBody("");setPhoto(null);stick.current=true;
        await refresh();
      } else setError("Не удалось отправить. Попробуйте ещё раз.");
      setBusy(false);
    }}>
      {photo && <button className="remove-photo" type="button" disabled={busy} onClick={()=>setPhoto(null)}><Image src={photo} width={44} height={44} unoptimized alt="Фото"/>Удалить фото</button>}
      <label><Image src="/birka/chat-clip.svg" width={13.9337} height={15.2518} alt="" unoptimized/>
        <input type="file" accept="image/*" aria-label="Прикрепить фото" disabled={busy} onChange={async e=>{
          const file=e.target.files?.[0];e.target.value="";
          if(!file) return;
          setBusy(true);setError("");
          try{ setPhoto(await compress(file)); }catch{ setError("Выберите изображение до 15 МБ"); }
          setBusy(false);
        }}/>
      </label>
      <input type="text" aria-label="Сообщение" placeholder="Напишите сообщение" maxLength={2000} readOnly={busy}
        value={body} onChange={e=>setBody(e.target.value)}/>
      {(body.trim()||photo) && <button type="submit" disabled={busy} aria-label="Отправить">{busy?"…":"↑"}</button>}
    </form>
  </>;
}
