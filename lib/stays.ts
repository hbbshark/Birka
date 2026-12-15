import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Stay = {
  id: string; code: string; state: "active" | "upcoming" | "archived";
  room_number: string; floor: number; city: string; address: string;
  dates: string; guests: number; entered: boolean; welcome_pending?: boolean;
};

export async function stays(client: SupabaseClient, owner: string) {
  const { data, error } = await client.from("bookings").select("*").eq("user_id", owner).order("code").returns<Stay[]>();
  if (error && ["42P01","PGRST205"].includes(error.code)) return undefined;
  if (error) throw new Error("Cannot load stays");
  return data;
}

export async function currentStay(client: SupabaseClient, owner: string) {
  const list = await stays(client, owner);
  return list === undefined ? undefined : list.find(item => item.state === "active") ?? null;
}
