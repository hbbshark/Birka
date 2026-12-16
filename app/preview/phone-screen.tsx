"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./preview.module.css";

export function PhoneScreen({ children, initialPath = "/" }: { children: ReactNode; initialPath?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [intake, setIntake] = useState(false);
  const [lightBar, setLightBar] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  useEffect(() => {
    function message(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "birka:intake") {
        setIntake(event.data.open === true);
        setLightBar(event.data.lightBar === true);
      }
      if (event.data?.type === "birka:service-sheet" && typeof event.data.open === "boolean") setDimmed(event.data.open);
    }
    window.addEventListener("message", message);
    return () => window.removeEventListener("message", message);
  }, []);
  return <div className={styles.screen} data-intake={intake} data-light-bar={lightBar}>
    <iframe ref={frame} data-birka-preview="iphone" className={styles.app} src={initialPath} title="Приложение Birka — интерактивный экран iPhone" onLoad={() => setDimmed(!!frame.current?.contentDocument?.querySelector('[role="dialog"].service-sheet'))} />
    {children}
    {dimmed && <div className={styles.statusShade} aria-hidden="true" />}
  </div>;
}
