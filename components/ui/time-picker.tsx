"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

const pad = (value: number) => String(value).padStart(2, "0");
const wrap = (value: number, length: number) => (value % length + length) % length;
const offsets = [-2, -1, 0, 1, 2];

function TimeWheel({ label, value, step, count, disabled, onChange }: {
  label: string; value: number; step: number; count: number; disabled: boolean; onChange: (value: number) => void;
}) {
  const wheel = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ y: number; moved: boolean } | null>(null);
  const change = useRef(onChange);
  useEffect(() => { change.current = onChange; }, [onChange]);
  useEffect(() => {
    const element = wheel.current;
    if (!element || disabled) return;
    let delta = 0;
    function scroll(event: WheelEvent) {
      event.preventDefault();
      delta += event.deltaY;
      if (Math.abs(delta) >= 20) { change.current(wrap(value / step + Math.sign(delta), count) * step); delta = 0; }
    }
    element.addEventListener("wheel", scroll, { passive: false });
    return () => element.removeEventListener("wheel", scroll);
  }, [value, step, count, disabled]);

  function choose(offset: number) { if (!disabled) onChange(wrap(value / step + offset, count) * step); }
  function keydown(event: KeyboardEvent) {
    const delta = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (delta) { event.preventDefault(); choose(delta); }
    if (event.key === "Home" || event.key === "End") { event.preventDefault(); onChange(event.key === "Home" ? 0 : (count - 1) * step); }
  }

  return <div ref={wheel} className="time-wheel" role="spinbutton" tabIndex={disabled ? -1 : 0}
    aria-label={label} aria-valuemin={0} aria-valuemax={(count - 1) * step} aria-valuenow={value} aria-valuetext={pad(value)} aria-disabled={disabled}
    onKeyDown={keydown}
    onPointerDown={event => {
      if (disabled) return;
      gesture.current = { y: event.clientY, moved: false };
      event.currentTarget.focus({ preventScroll: true });
    }}
    onPointerMove={event => {
      const current = gesture.current;
      if (!current || disabled || event.buttons === 0) return;
      const height = event.currentTarget.clientHeight / 5;
      const delta = Math.trunc((current.y - event.clientY) / height);
      if (!delta) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      current.moved = true;
      current.y -= delta * height;
      choose(delta);
    }}
    onPointerUp={() => { /* Keep moved until the synthetic click has been suppressed. */ }}
    onPointerCancel={() => { gesture.current = null; }}
    onClickCapture={event => { if (gesture.current?.moved) { event.preventDefault(); event.stopPropagation(); } gesture.current = null; }}>
    {offsets.map(offset => <button key={offset} type="button" className={`time-wheel-option time-wheel-distance-${Math.abs(offset)}`} tabIndex={-1} aria-hidden="true" disabled={disabled}
      onClick={() => choose(offset)}>{pad(wrap(value / step + offset, count) * step)}</button>)}
  </div>;
}

export function TimePicker({ label, value, onChange, disabled = false, name = "requested_time" }: {
  label: string; value: string; onChange: (value: string) => void; disabled?: boolean; name?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const hour = Number(value.slice(0, 2));
  const minute = Number(value.slice(3, 5));
  return <div className="service-time-field" data-expanded={expanded}>
    <input type="hidden" name={name} value={value} />
    <button type="button" className="service-time-toggle" aria-expanded={expanded} aria-controls={id} disabled={disabled} onClick={() => setExpanded(open => !open)}>
      <span>{label}</span><span className="service-time-chevron" aria-hidden="true"><Image src="/birka/chevron-time.svg" width={8} height={14.5} alt="" unoptimized /></span>
    </button>
    <div id={id} className="service-time-track">
      <div className="service-time-selection" aria-hidden="true" />
      {expanded ? <>
        <TimeWheel label="Часы" value={hour} step={1} count={24} disabled={disabled} onChange={next => onChange(`${pad(next)}:${pad(minute)}`)} />
        <b aria-hidden="true">:</b>
        <TimeWheel label="Минуты" value={minute} step={5} count={12} disabled={disabled} onChange={next => onChange(`${pad(hour)}:${pad(next)}`)} />
      </> : <button type="button" className="service-time-value" aria-label={`${label}: ${value}. Изменить время`} disabled={disabled} onClick={() => setExpanded(true)}><span>{pad(hour)}</span><b>:</b><span>{pad(minute)}</span></button>}
    </div>
  </div>;
}
