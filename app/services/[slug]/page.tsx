import { Suspense } from "react";
import { Catalog } from "@/components/services/catalog";
import { ServiceSheetState } from "@/components/services/service-sheet-state";
import { UnavailableService } from "@/components/services/unavailable-service";

export default function ServicePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ state?: string; receipt?: string }> }) {
  return <><Catalog /><Suspense fallback={<ServiceSheetState title="Заказ услуги" loading />}><UnavailableService params={params} searchParams={searchParams} /></Suspense></>;
}
