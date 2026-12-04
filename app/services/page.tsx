import { Suspense } from "react";
import { ServicesScreen } from "@/components/services/services-screen";
import { ScreenState } from "@/components/services/screen-state";

export default function ServicesPage() {
  return <Suspense fallback={<main className="catalog-page"><ScreenState state="loading" /></main>}><ServicesScreen /></Suspense>;
}
