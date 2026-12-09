import { notFound } from "next/navigation";
import { ServiceSheetState } from "./service-sheet-state";
import { serviceGroups } from "@/lib/services";

export async function UnavailableService({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = serviceGroups.flatMap(group => group.services).find(service => service.slug === slug);
  if (!service) notFound();
  return <ServiceSheetState title={service.lines.join(" ")} />;
}

