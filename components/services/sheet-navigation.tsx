"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useRouter } from "next/navigation";

const InterceptedSheet = createContext(false);

export function SheetRouteProvider({ children }: { children: ReactNode }) {
  return <InterceptedSheet.Provider value={true}>{children}</InterceptedSheet.Provider>;
}

export function useSheetNavigation() {
  const intercepted = useContext(InterceptedSheet);
  const router = useRouter();
  const close = useCallback(() => intercepted ? router.back() : router.replace("/services", { scroll: false }), [intercepted, router]);
  return { intercepted, close };
}
