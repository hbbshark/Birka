import { Catalog } from "@/components/services/catalog";
import { ServiceSheetState } from "@/components/services/service-sheet-state";

export default function Loading() {
  return <><Catalog /><ServiceSheetState title="Заказ услуги" loading /></>;
}
