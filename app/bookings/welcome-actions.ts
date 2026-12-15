"use server";

import { requestContext } from "@/lib/requests-server";

export async function prepareFirstStay() {
  try {
    const context = await requestContext();
    if (!context || context.staff) return "error";
    const {data,error} = await context.supabase.rpc("prepare_first_stay");
    if (error?.code === "PGRST202") return "existing";
    return data === "ready" || data === "existing" || data === "full" ? data as string : "error";
  } catch { return "error"; }
}

export async function activateFirstStay(code: string) {
  if (!/^\d{1,20}$/.test(code)) return false;
  try {
    const context = await requestContext();
    if (!context || context.staff) return false;
    const {data,error} = await context.supabase.rpc("change_stay",{operation:"select",target:code});
    if (!error && data === true) return true;
    // Another tab may already have confirmed this very booking.
    const active = await context.supabase.from("bookings").select("code")
      .eq("user_id",context.userId).eq("state","active").eq("code",code).maybeSingle();
    return active.data?.code === code;
  } catch { return false; }
}
