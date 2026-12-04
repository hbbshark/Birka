import { Suspense } from "react";
import { Catalog } from "@/components/services/catalog";
import { PillowForm } from "@/components/services/pillow-form";

export default function PillowPage() {
  return <><Catalog /><Suspense fallback={null}><PillowForm /></Suspense></>;
}
