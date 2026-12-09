"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { ScreenState } from "./screen-state";
import { LoadingSpinner } from "@/components/ui/loading-spinner";

export function HomeState({ children }: { children: ReactNode }) {
  const state = useSearchParams().get("state") ?? "success";
  if (state === "loading") return <main className="home-page"><LoadingSpinner /></main>;
  if (!["loading", "empty", "error"].includes(state)) return children;
  return <><main className="home-page"><h1 className="welcome">Добро пожаловать<br />в Birka</h1><ScreenState state={state} home /></main><BottomNavigation /></>;
}
