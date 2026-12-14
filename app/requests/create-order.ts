"use server";

import { redirect, RedirectType } from "next/navigation";
import { createServiceRequest, updateServiceRequest, deleteServiceRequest } from "./actions";
import { getServiceDefinition } from "@/lib/service-order";
import { validRequestId, type RequestActionState } from "@/lib/requests";

export async function submitServiceOrder(previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  if (form.get("intent") === "edit") {
    const updated = await updateServiceRequest(previous, form);
    if (updated.savedId) redirect("/requests/" + updated.savedId, RedirectType.replace);
    return updated;
  }
  const slug = String(form.get("service_slug") ?? "");
  const result = await createServiceRequest(previous, form);
  if (result.savedId && validRequestId(result.savedId) && getServiceDefinition(slug)) {
    // Server-owned navigation survives refreshes/remounts of the client form.
    redirect(`/services/${slug}?receipt=${encodeURIComponent(result.savedId)}`, RedirectType.replace);
  }
  return result;
}

export async function removeGuestOrder(previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  const result = await deleteServiceRequest(previous, form);
  if (result.savedId) redirect("/requests", RedirectType.replace);
  return result;
}
