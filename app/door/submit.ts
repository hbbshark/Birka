"use server";

import { requestContext } from "@/lib/requests-server";
import { validRequestId } from "@/lib/requests";

export async function inspectRoom(booking: string, answers: unknown) {
  if (!validRequestId(booking) || !Array.isArray(answers) || answers.length !== 7) return false;
  const clean = [];
  for (const item of answers) {
    if (!item || ![1,2,3].includes(item.rating) || typeof item.comment !== "string" ||
      item.comment.length > 500 || !Array.isArray(item.photos) || item.photos.length > 2 ||
      item.photos.some((photo: unknown) => typeof photo !== "string" || photo.length > 56000 ||
        !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo))) return false;
    clean.push({ rating: item.rating, comment: item.comment.trim(), photos: item.photos });
  }
  const context = await requestContext();
  if (!context || context.staff) return false;
  const { error } = await context.supabase.from("inspections").insert({booking_id:booking, answers:clean});
  return !error;
}
