import { Suspense } from "react";
import { Catalog } from "@/components/services/catalog";
import { PillowContent } from "@/components/services/pillow-content";
import { ServiceSheetState } from "@/components/services/service-sheet-state";

export default function PillowPage({ searchParams }: { searchParams: Promise<{ state?: string; receipt?: string }> }) {
  return <><Catalog /><Suspense fallback={<ServiceSheetState loading />}><PillowContent searchParams={searchParams} /></Suspense></>;
}
