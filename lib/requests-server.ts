import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function requestContext() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error?.name === "AuthSessionMissingError" || (!error && !data.user)) return null;
  if (error || !data.user) throw new Error("Authentication unavailable");
  const profile = await supabase.from("profiles").select("role,display_name,room_number").eq("id", data.user.id).single();
  if (profile.error || !profile.data) throw new Error("Profile unavailable");
  if (profile.data.role !== "staff" && profile.data.role !== "guest") throw new Error("Invalid role");
  const displayName = typeof profile.data.display_name === "string" ? profile.data.display_name.trim() || "Гость" : "Гость";
  return { supabase, userId: data.user.id, signedInAt: data.user.last_sign_in_at, staff: profile.data.role === "staff", displayName, profileRoom: profile.data.room_number as string };
}
