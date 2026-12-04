"use client";

import { useSearchParams } from "next/navigation";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { Catalog } from "./catalog";
import { ScreenState } from "./screen-state";

export function ServicesScreen() {
  const state = useSearchParams().get("state") ?? "success";
  if (!["loading", "empty", "error"].includes(state)) return <Catalog />;
  return <><main className="catalog-page"><header className="catalog-header"><h1>Услуги отеля</h1></header><ScreenState state={state} /></main><BottomNavigation activeTab="services" /></>;
}
