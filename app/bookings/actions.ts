"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";

export async function changeStay(_state: string, form: FormData) {
  const operation = form.get("operation");
  const target = String(form.get("code") ?? "").trim();
  if (!/^\d{1,20}$/.test(target) || !["add","select","remove","enter"].includes(String(operation))) return "Проверьте номер бронирования.";
  const context = await requestContext();
  if (!context || context.staff) return "Войдите как гость.";
  const { data, error } = await context.supabase.rpc("change_stay", { operation, target });
  if (error) return "Не удалось обновить бронирование. Попробуйте ещё раз.";
  if (!data) return operation === "add" ? "Бронирование не найдено или уже добавлено." : "Обновите список бронирований.";
  revalidatePath("/", "layout");
  if (operation === "enter") return "entered";
  redirect(operation === "select" ? "/" : "/bookings");
}
