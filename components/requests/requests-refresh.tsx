"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export function RequestsRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    function refresh() {
      if (pending || document.visibilityState !== "visible" || !navigator.onLine || document.documentElement.hasAttribute("data-service-sheet-open")) return;
      const editing = Array.from(document.querySelectorAll('.request-editor[open], form[aria-busy="true"]')).some(element => element.getClientRects().length > 0);
      if (editing) return;
      startTransition(() => router.refresh());
    }
    const timer = window.setInterval(refresh, 5000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [router, pending]);
  return null;
}
