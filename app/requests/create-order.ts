"use server";

import { redirect, RedirectType } from "next/navigation";
import { createServiceRequest } from "./actions";
import { getServiceDefinition } from "@/lib/service-order";
import { validRequestId, type RequestActionState } from "@/lib/requests";

export async function submitServiceOrder(previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  const slug = String(form.get("service_slug") ?? "");
  const result = await createServiceRequest(previous, form);
  if (result.savedId && validRequestId(result.savedId) && getServiceDefinition(slug)) {
    // Server-owned navigation survives refreshes/remounts of the client form.
    redirect(`/services/${slug}?receipt=${encodeURIComponent(result.savedId)}`, RedirectType.replace);
  }
  return result;
}
