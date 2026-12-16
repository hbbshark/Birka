"use server";

import { requestContext } from "@/lib/requests-server";
import { validRequestId } from "@/lib/requests";
import { validQuestion, allowQuestion, answer } from "@/lib/assistant.mjs";

export async function askAssistant(question:string) {
  try {
    if (!validQuestion(question)) return {state:"error"};
    const ctx = await requestContext();
    if (!ctx || ctx.staff) return {state:"error"};
    if (!allowQuestion(ctx.userId)) return {state:"limit"};
    const {data,error} = await ctx.supabase.from("chat_messages")
      .select("from_staff,request_id,order:service_requests(status)")
      .eq("guest_id",ctx.userId).order("id",{ascending:false}).limit(1)
      .maybeSingle<{from_staff:boolean;request_id:string|null;order:{status:string}|null}>();
    if (error) return {state:"error"};
    if (data?.request_id && (!data.order || ["pending","in_progress","paused"].includes(data.order.status)))
      return {state:"staff"};
    const catalog = await ctx.supabase.from("services").select("name,price,pricing_mode")
      .eq("is_active",true).order("slug");
    if (catalog.error) return {state:"error"};
    const result = await answer(question,catalog.data);
    return {state:result.state,text:result.text};
  } catch { return {state:"error"}; }
}

export type Thread = { guest: string; request: string | null; staff: boolean };
export type Message = {
  id: number; body: string; photo: string | null; created_at: string; from_staff: boolean;
  order: { status:string; service: {name:string} } | null;
};

async function database(thread: Thread) {
  const ctx = await requestContext();
  if (!ctx || ctx.staff !== thread.staff || (!ctx.staff && thread.guest !== ctx.userId)
    || !validRequestId(thread.guest) || (thread.request !== null && !validRequestId(thread.request))) throw Error("Chat unavailable");
  return ctx.supabase;
}

export async function messages(thread: Thread, after = 0, before = 0) {
  try {
    const db = await database(thread);
    let query = db.from("chat_messages")
      .select("id,body,photo,created_at,from_staff,order:service_requests(status,service:services(name))")
      .eq("guest_id",thread.guest);
    if (thread.staff) query = thread.request ? query.eq("request_id",thread.request) : query.is("request_id",null);
    if (after) query = query.gt("id",after);
    if (before) query = query.lt("id",before);
    const { data,error } = await query.order("id",{ ascending:!!after }).limit(25).returns<Message[]>();
    if (error) return null;
    return after ? data : data.reverse();
  } catch { return null; }
}

export async function send(thread: Thread, body: string, photo: string | null) {
  try {
    if (typeof body !== "string" || body.length > 2000 || (!body.trim() && !photo)
      || (photo !== null && (typeof photo !== "string" || photo.length > 250000 || !photo.startsWith("data:image/jpeg;base64,/9j/")))) return false;
    const db = await database(thread);
    let requestId = thread.request;
    if (!thread.staff) {
      // The order can finish while the guest is typing. Read its current status
      // at send time, even if the last chat message has not changed.
      const { data, error } = await db.from("chat_messages")
        .select("request_id,order:service_requests(status)")
        .eq("guest_id",thread.guest).order("id",{ ascending:false }).limit(1)
        .maybeSingle<{ request_id:string|null; order:{status:string}|null }>();
      if (error) return false;
      requestId = data?.order && ["pending","in_progress","paused"].includes(data.order.status)
        ? data.request_id : null;
    }
    const { error } = await db.from("chat_messages").insert({
      guest_id:thread.guest, request_id:requestId, body:body.trim(), photo,
    });
    return !error;
  } catch { return false; }
}
