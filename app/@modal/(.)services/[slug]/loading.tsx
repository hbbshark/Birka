import { ServiceSheetState } from "@/components/services/service-sheet-state";
import { SheetRouteProvider } from "@/components/services/sheet-navigation";
export default function Loading() { return <SheetRouteProvider><ServiceSheetState title="Заказ услуги" loading /></SheetRouteProvider>; }
