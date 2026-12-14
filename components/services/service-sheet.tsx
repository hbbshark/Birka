"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useSheetNavigation } from "./sheet-navigation";
import { GlassSurface } from "@/components/ui/glass-surface";
import { HomeIcon } from "@/components/home/home-icon";

const activeSheets = new Set<HTMLElement>();
const backgroundInert = new Map<HTMLElement, boolean>();
let savedOverflow = "";

function syncBrowserSurface() {
  const open = activeSheets.size > 0;
  if (open) {
    document.querySelectorAll<HTMLElement>("main, nav").forEach(element => {
      if (Array.from(activeSheets).some(sheet => element.contains(sheet))) return;
      if (!backgroundInert.has(element)) backgroundInert.set(element, element.inert);
      element.inert = true;
    });
  } else {
    backgroundInert.forEach((value, element) => { element.inert = value; });
    backgroundInert.clear();
  }
  document.documentElement.toggleAttribute("data-service-sheet-open", open);
  const color = getComputedStyle(document.documentElement).getPropertyValue(open ? "--sheet-browser-color" : "--color-canvas").trim();
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(meta => { if (meta.content !== color) meta.content = color; });
}

export function ServiceSheet({ title, children, onClose }: { title: string; children: ReactNode; onClose?: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const navigation = useSheetNavigation();
  const close = onClose ?? navigation.close;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    if (!activeSheets.size) savedOverflow = document.documentElement.style.overflow;
    activeSheets.add(dialog);
    dialog.dataset.sheetReady = "true";
    document.documentElement.style.overflow = "hidden";
    syncBrowserSurface();
    // Streaming navigation can replace Next's viewport metadata after this effect.
    const themeObserver = new MutationObserver(syncBrowserSurface);
    themeObserver.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["content"] });
    if (window.parent !== window) window.parent.postMessage({ type: "birka:service-sheet", open: true }, window.location.origin);
    dialog?.focus({ preventScroll: true });
    function keydown(event: KeyboardEvent) {
      if (Array.from(activeSheets).at(-1) !== dialog) return;
      if (event.key === "Escape") { event.preventDefault(); close(); }
      if (event.key !== "Tab") return;
      const items = Array.from(dialog!.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]'))
        .filter(item => !item.closest("[inert]") && item.getClientRects().length && getComputedStyle(item).visibility !== "hidden");
      const first = items[0], last = items.at(-1);
      if (!first) { event.preventDefault(); dialog!.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last!.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog)) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("keydown", keydown);
      themeObserver.disconnect();
      activeSheets.delete(dialog);
      delete dialog.dataset.sheetReady;
      syncBrowserSurface();
      if (!activeSheets.size) {
        document.documentElement.style.overflow = savedOverflow;
        if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
      }
      if (window.parent !== window) window.parent.postMessage({ type: "birka:service-sheet", open: activeSheets.size > 0 }, window.location.origin);
    };
  }, [close]);
  return <div className="sheet-layer">
    <div className="sheet-scrim" aria-hidden="true" />
    <div className="safari-top-edge" aria-hidden="true" />
    <div className="safari-bottom-edge" aria-hidden="true" />
    <div ref={dialogRef} className="service-sheet" role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby={titleId}>
    <div className="sheet-grabber" aria-hidden="true" />
    <header className="sheet-header">
      <GlassSurface as="button" className="icon-button" type="button" aria-label="Закрыть оформление услуги" onClick={() => close()}><HomeIcon name="close" /></GlassSurface>
      <h1 id={titleId}>{title}</h1>
    </header>
    {children}
    </div>
  </div>;
}
