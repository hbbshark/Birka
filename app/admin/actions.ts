"use server";

import { revalidatePath } from "next/cache";
import { requestContext } from "@/lib/requests-server";
import { validRequestId, type RequestActionState, type RequestStatus } from "@/lib/requests";

const stale = "Заявка уже изменена. Обновите список и попробуйте снова.";

export async function changeRequestStatus(_previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  const id = String(form.get("id") ?? "");
  const version = String(form.get("version") ?? "");
  const target = String(form.get("status") ?? "");
  if (!validRequestId(id) || version.length > 64 || !/^\d{4}-\d{2}-\d{2}T/.test(version) || !Number.isFinite(Date.parse(version))) return { error: stale };
  if (!["in_progress", "paused", "completed", "cancelled"].includes(target)) return { error: "Выберите доступное действие." };
  try {
    const context = await requestContext();
    if (!context?.staff) return { error: "Обрабатывать заявки может только администратор." };
    const current = await context.supabase.from("service_requests").select("status,updated_at").eq("id", id).maybeSingle();
    if (current.error || !current.data) return { error: stale };
    const status = current.data.status as RequestStatus;
    const allowed = status === "pending" ? target === "in_progress"
      : (status === "in_progress" || status === "paused") &&
        (target === "completed" || target === "cancelled" || target === (status === "paused" ? "in_progress" : "paused"));
    if (!allowed) return { error: stale };
    // Update only status; filter the version and prior status atomically against races.
    const saved = await context.supabase.from("service_requests").update({ status: target })
      .eq("id", id).eq("status", status).eq("updated_at", version).select("id").maybeSingle();
    if (saved.error || !saved.data) return { error: stale };
    revalidatePath("/admin");
    revalidatePath("/requests");
    revalidatePath("/");
    return { savedId: saved.data.id, notice: "Статус заявки обновлён." };
  } catch {
    return { error: "Не удалось обновить статус. Проверьте соединение и попробуйте снова." };
  }
}
