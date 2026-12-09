"use server";

import { revalidatePath } from "next/cache";
import { requestContext } from "@/lib/requests-server";
import { isRequestStatus, requestError, validRequestId, validateRequest, type RequestActionState } from "@/lib/requests";

const unavailable = "Заявка недоступна или уже изменена. Обновите список и попробуйте снова.";
const signIn = "Сессия завершилась. Войдите в аккаунт и повторите действие.";

function identity(form: FormData) {
  const id = String(form.get("id") ?? "");
  const version = String(form.get("version") ?? "");
  if (!validRequestId(id) || version.length > 64 || !/^\d{4}-\d{2}-\d{2}T/.test(version) || !Number.isFinite(Date.parse(version))) return null;
  return { id, version };
}

export async function createServiceRequest(_previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  const quantity = String(form.get("quantity") ?? "");
  const comment = String(form.get("comment") ?? "");
  const invalid = validateRequest(quantity, comment);
  if (invalid) return { error: invalid };
  try {
    const context = await requestContext();
    if (!context) return { error: signIn };
    const { supabase, userId } = context;
    // The form cannot select a different service, owner, tariff or room.
    const service = await supabase.from("services").select("id").eq("slug", "pillow").eq("is_active", true).maybeSingle();
    if (service.error) return { error: "Не удалось проверить доступность услуги. Попробуйте ещё раз." };
    if (!service.data) return { error: "Заказ подушек сейчас недоступен. Попробуйте позже." };
    const result = await supabase.from("service_requests").insert({
      user_id: userId, service_id: service.data.id, quantity: Number(quantity), comment: comment.trim(),
    }).select("id,quantity,unit_price,total_amount").single();
    if (result.error) return { error: requestError(result.error.code) };
    if (!result.data) return { error: "Не удалось подтвердить сохранение. Проверьте список заявок перед повторной отправкой." };
    revalidatePath("/requests");
    revalidatePath("/");
    revalidatePath("/services/pillow");
    return { savedId: result.data.id, savedQuantity: result.data.quantity,
      savedUnitPrice: result.data.unit_price == null ? undefined : Number(result.data.unit_price),
      savedTotal: result.data.total_amount == null ? undefined : Number(result.data.total_amount),
      notice: "Заявка сохранена. Следите за статусом в разделе «Заявки»." };
  } catch {
    return { error: "Не удалось подтвердить отправку. Проверьте список заявок перед повторной попыткой." };
  }
}

export async function updateServiceRequest(_previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  const row = identity(form);
  if (!row) return { error: "Не удалось определить заявку. Обновите страницу." };
  const quantity = String(form.get("quantity") ?? "");
  const comment = String(form.get("comment") ?? "");
  const invalid = validateRequest(quantity, comment);
  if (invalid) return { error: invalid };
  try {
    const context = await requestContext();
    if (!context) return { error: signIn };
    const { supabase, userId, staff } = context;
    const current = await supabase.from("service_requests").select("user_id, status").eq("id", row.id).maybeSingle();
    if (current.error) return { error: requestError(current.error.code) };
    if (!current.data || (!staff && (current.data.user_id !== userId || current.data.status !== "pending"))) return { error: unavailable };
    const values: { quantity: number; comment: string; status?: string } = { quantity: Number(quantity), comment: comment.trim() };
    if (form.has("status")) {
      if (!staff) return { error: "Менять статус может только сотрудник." };
      const status = String(form.get("status"));
      if (!isRequestStatus(status)) return { error: "Выберите статус из списка." };
      values.status = status;
    }
    const result = await supabase.from("service_requests").update(values).eq("id", row.id).eq("updated_at", row.version).select("id").maybeSingle();
    if (result.error) return { error: requestError(result.error.code) };
    if (!result.data) return { error: unavailable };
    revalidatePath("/requests");
    revalidatePath("/");
    revalidatePath("/services/pillow");
    return { savedId: result.data.id, notice: "Изменения сохранены." };
  } catch {
    return { error: "Не удалось подтвердить изменение. Обновите список и проверьте заявку." };
  }
}

export async function deleteServiceRequest(_previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  const row = identity(form);
  if (!row || form.get("confirm") !== "delete") return { error: "Подтвердите удаление заявки." };
  try {
    const context = await requestContext();
    if (!context) return { error: signIn };
    const { supabase, userId, staff } = context;
    const current = await supabase.from("service_requests").select("user_id, status").eq("id", row.id).maybeSingle();
    if (current.error) return { error: requestError(current.error.code) };
    if (!current.data || (!staff && (current.data.user_id !== userId || current.data.status !== "pending"))) return { error: unavailable };
    const result = await supabase.from("service_requests").delete().eq("id", row.id).eq("updated_at", row.version).select("id").maybeSingle();
    if (result.error) return { error: requestError(result.error.code) };
    if (!result.data) return { error: unavailable };
    revalidatePath("/requests");
    revalidatePath("/");
    revalidatePath("/services/pillow");
    return { savedId: result.data.id, notice: "Заявка удалена." };
  } catch {
    return { error: "Не удалось подтвердить удаление. Обновите список и проверьте заявку." };
  }
}
