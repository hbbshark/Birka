import { Suspense } from "react";
import { PillowContent } from "@/components/services/pillow-content";
import { ServiceSheetState } from "@/components/services/service-sheet-state";
import { SheetRouteProvider } from "@/components/services/sheet-navigation";

export default function OrderSheet({ searchParams }: { searchParams: Promise<{ state?: string; receipt?: string }> }) {
  return <SheetRouteProvider><Suspense fallback={<ServiceSheetState loading />}><PillowContent searchParams={searchParams} /></Suspense></SheetRouteProvider>;
}
