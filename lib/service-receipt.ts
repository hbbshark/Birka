import type { SupabaseClient } from "@supabase/supabase-js";
import { validRequestId, type RequestActionState } from "./requests";

type ReceiptRow = { id: string; quantity: number; unit_price: number; total_amount: number; pricing_pending?: boolean; requested_time?: string | null };

export async function getServiceReceipt(supabase: SupabaseClient, userId: string, slug: string, id: string): Promise<RequestActionState | null> {
  if (!validRequestId(id)) return null;
  const select = (columns: string) => supabase.from("service_requests").select(columns)
    .eq("id", id).eq("user_id", userId).eq("service.slug", slug).returns<ReceiptRow[]>().maybeSingle();
  let result = await select("id,quantity,unit_price,total_amount,pricing_pending,requested_time,service:services!inner(slug)");
  if (slug === "pillow" && result.error && ["42703", "PGRST204"].includes(result.error.code)) {
    result = await select("id,quantity,unit_price,total_amount,service:services!inner(slug)");
  }
  const row = result.data;
  if (result.error || !row || !Number.isFinite(Number(row.unit_price)) || !Number.isFinite(Number(row.total_amount))) return null;
  return { savedId: row.id, savedQuantity: row.quantity, savedUnitPrice: Number(row.unit_price), savedTotal: Number(row.total_amount), savedPricingPending: row.pricing_pending ?? false, savedTime: row.requested_time };
}
