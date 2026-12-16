"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { HomeIcon } from "@/components/home/home-icon";
import { inspectRoom } from "./submit";

const steps = [
  ["Чистота","Свежо и чисто?","Посмотрите на постель и полотенца. Проверьте, нет ли посторонних запахов."],
  ["Мебель","Мебель в порядке?","Осмотрите кровать, стол и кресла. Всё ли целое, чистое и удобное?"],
  ["Сантехника","Сантехника работает?","Проверьте горячую воду и напор. Посмотрите, нет ли протечек."],
  ["Техника","Всё включается?","Проверьте свет, розетки, кондиционер и подключение к Wi-Fi."],
  ["Двери и окна","Ничего не заедает?","Проверьте, легко ли открываются и надёжно ли закрываются двери и окна."],
  ["Комплектация","Всё на месте?","Посмотрите, хватает ли полотенец, косметики и других вещей из описания номера."],
  ["Бронирование","Всё как ожидали?","Сравните номер, кровать и другие условия с вашим бронированием."],
];
type Answer = { rating: number; comment: string; photos: string[] };

// Decode locally and strip camera metadata. Fourteen pictures must fit one server action.
async function thumbnail(file: File) {
  if (!file.type.startsWith("image/") || file.size > 20000000) throw Error();
  const img = new window.Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    for (const side of [800,600,440,320,220]) {
      const ratio = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1,Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1,Math.round(img.naturalHeight * ratio));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error();
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg",.76);
      if (data.startsWith("data:image/jpeg;") && data.length <= 56000) return data;
    }
    throw Error();
  } finally { URL.revokeObjectURL(url); }
}

export function Inspection({ id, back, finish }: { id: string; back: () => void; finish: () => void }) {
  const [answers, setAnswers] = useState<Answer[]>(() => steps.map(() => ({rating:0,comment:"",photos:[]})));
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error,setError] = useState("");
  const touch = useRef(0);
  const current = answers[index];
  const [topic, title, prompt] = steps[index];
  const last = index === steps.length-1;
  function change(patch: Partial<Answer>) {
    setAnswers(prev => prev.map((v,i) => i === index ? {...v,...patch} : v));
  }
  function move(to: number) {
    if (busy || to >= steps.length || answers.slice(0,to).some(v => !v.rating)) return;
    if (to < 0) return back();
    setError(""); setIndex(to);
  }
  async function add(files: File[]) {
    if (!files.length || busy) return;
    if (files.length + current.photos.length > 2) return setError("К каждому пункту можно добавить до двух фото.");
    setBusy(true); setError("");
    try {
      const photos = [...current.photos];
      for (const file of files) photos.push(await thumbnail(file));
      change({photos});
    } catch { setError("Не удалось открыть фото. Выберите изображение до 20 МБ."); }
    finally { setBusy(false); }
  }
  async function next() {
    if (!current.rating || busy) return;
    if (!last) return move(index+1);
    if (!answers.every(v => v.rating)) return;
    setBusy(true); setError("");
    try {
      const submitted = answers.map(answer => answer.rating === 3
        ? { rating: 3, comment: "", photos: [] } : answer);
      if (!await inspectRoom(id,submitted)) throw Error();
      finish();
    } catch { setError("Не удалось сохранить осмотр. Проверьте бронирование и повторите попытку."); }
    finally { setBusy(false); }
  }
  return <main className="catalog-page guest-detail inspection">
    <header className="catalog-header back-header"><button className="inspect-back" aria-label="Назад" disabled={busy} onClick={() => move(index-1)}><HomeIcon name="chevron-right" /></button><h1>Осмотр номера</h1></header>
    <p>Осмотритесь и выберите оценку<br />для каждого пункта.</p>
    <section aria-live="polite" className="inspect-step" onTouchStart={e => touch.current = e.touches[0].clientX} onTouchEnd={e => {
      const delta = e.changedTouches[0].clientX - touch.current;
      if (Math.abs(delta)>50) move(Math.max(0,index + (delta<0 ? 1 : -1)));
    }}>
      <b>0{index+1}</b><div><small>{topic}</small><h2>{title}</h2><p>{prompt}</p></div>
    </section>
    <div className="step-dots">{steps.map(([label],i) => <button key={label} aria-label={label} aria-current={i===index ? "step" : undefined} onClick={() => move(i)} disabled={busy || answers.slice(0,i).some(v => !v.rating)} />)}</div>
    <div className="moods">{["Плохо","Нормально","Отлично"].map((label,i) =>
      <button key={label} disabled={busy} aria-label={label} aria-pressed={current.rating===i+1} onClick={() => { setError(""); change({rating:i+1}); }}>
        <span aria-hidden="true" style={{maskImage:`url(/birka/mood-${i}.svg)`}} /></button>)}</div>
    {(current.rating === 1 || current.rating === 2) && <div className="comment-field">
      <label htmlFor="note">Комментарий</label>
      <textarea id="note" disabled={busy} value={current.comment} placeholder="Необязательно" maxLength={500} onChange={e => change({comment:e.target.value})} />
      <div className="inspection-photos">
        {current.photos.map((src,i) => <button key={i} disabled={busy} aria-label={`Удалить фото ${i+1}`} onClick={() => change({photos:current.photos.filter((_,j)=>i!==j)})}><Image src={src} width={80} height={80} alt="" unoptimized /><span>×</span></button>)}
        {current.photos.length<2 && ["Выбрать фото","Сделать фото"].map((label,i) => <label key={label} title={label}>
          <Image src={i ? "/birka/camera-small.svg" : "/birka/paperclip-small.svg"} width={16} height={16} alt="" unoptimized />
          <input aria-label={label} type="file" accept="image/*" disabled={busy} multiple={!i} capture={i ? "environment" : undefined}
          onChange={event => { void add(Array.from(event.target.files ?? [])); event.target.value=""; }} /></label>)}
      </div>
    </div>}
    <div className="guest-actions">
      {error && <p role="alert">{error}</p>}
      {!current.rating && <p>Выберите оценку, чтобы продолжить</p>}
      <button className="primary-action" disabled={busy || !current.rating} onClick={next}>{busy ? "Подождите…" : last ? "Завершить осмотр" : "Дальше"}</button>
    </div>
  </main>;
}
