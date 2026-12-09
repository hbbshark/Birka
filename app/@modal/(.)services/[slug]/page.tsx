import { Suspense } from "react";
import { UnavailableService } from "@/components/services/unavailable-service";
import { ServiceSheetState } from "@/components/services/service-sheet-state";
import { SheetRouteProvider } from "@/components/services/sheet-navigation";

export default function OrderSheet({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ state?: string; receipt?: string }> }) {
  return <SheetRouteProvider><Suspense fallback={<ServiceSheetState title="Заказ услуги" loading />}><UnavailableService params={params} searchParams={searchParams} /></Suspense></SheetRouteProvider>;
}
