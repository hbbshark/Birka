import { Suspense } from "react";
import { UnavailableService } from "@/components/services/unavailable-service";
import { ServiceSheetState } from "@/components/services/service-sheet-state";
import { SheetRouteProvider } from "@/components/services/sheet-navigation";

export default function OrderSheet({ params }: { params: Promise<{ slug: string }> }) {
  return <SheetRouteProvider><Suspense fallback={<ServiceSheetState title="Заказ услуги" loading />}><UnavailableService params={params} /></Suspense></SheetRouteProvider>;
}
