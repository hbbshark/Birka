"use client";

import { useLayoutEffect, useState } from "react";

const periods = ["Доброй ночи", "Доброе утро", "Добрый день", "Добрый вечер"];
const storageKey = "birka:home-greeting";

export function Greeting({ name, login, firstStay }: {
  name: string;
  login: string;
  firstStay: boolean;
}) {
  const [view, setView] = useState({ phrase: "Добро пожаловать", compact: false });

  useLayoutEffect(() => {
    let welcome = firstStay;
    let compact = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (saved?.login === login) {
        welcome ||= saved.welcome === true;
        compact = saved.compact === true;
      }
    } catch { /* Storage can be disabled in an embedded browser. */ }

    function save() {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ login, welcome, compact }));
      } catch { /* Keep this screen usable without storage. */ }
    }

    let timer: number;
    function update() {
      clearTimeout(timer);
      const now = new Date();
      const period = Math.floor(now.getHours() / 6);
      setView({ phrase: welcome ? "Добро пожаловать" : periods[period], compact });
      if (!welcome) {
        const next = new Date(now);
        next.setHours((period + 1) * 6, 0, 0, 0);
        timer = window.setTimeout(update, next.getTime() - now.getTime());
      }
    }
    function onNavigate(event: MouseEvent) {
      if (compact || !(event.target instanceof Element)) return;
      const link = event.target.closest(".home-page a, .bottom-navigation a");
      if (!link || link.getAttribute("href") === "/") return;
      compact = true;
      save();
      update();
    }
    save();
    update();
    document.addEventListener("click", onNavigate, true);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onNavigate, true);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pageshow", update);
    };
  }, [firstStay, login]);

  return <h1 className={view.compact ? "welcome compact" : "welcome"}>{view.phrase},<br />{name}</h1>;
}
