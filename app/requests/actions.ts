"use server";

import { revalidatePath } from "next/cache";
import { requestContext } from "@/lib/requests-server";
import { isRequestStatus, requestError, validRequestId, validateRequest, type RequestActionState } from "@/lib/requests";

import { getServiceDefinition, validateServiceDetails } from "@/lib/service-order";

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
  const slug = String(form.get("service_slug") ?? "");
  const requestedTime = String(form.get("requested_time") ?? "");
  const invalid = validateServiceDetails(slug, quantity, comment, requestedTime);
  if (invalid) return { error: invalid };
  try {
    const context = await requestContext();
    if (!context) return { error: signIn };
    const { supabase, userId } = context;
    // Slug is restricted to the catalogue; tariff/room/owner come from verified server data.
    let service: { data: { id: string; pricing_mode?: string } | null; error: { code: string } | null } = await supabase.from("services").select("id,pricing_mode").eq("slug", slug).eq("is_active", true).maybeSingle();
    let legacySchema = false;
    if (slug === "pillow" && service.error && ["42703", "PGRST204"].includes(service.error.code)) {
      const legacy = await supabase.from("services").select("id").eq("slug", "pillow").eq("is_active", true).maybeSingle();
      service = { ...legacy, data: legacy.data ? { ...legacy.data, pricing_mode: "fixed" } : null };
      legacySchema = true;
    }
    if (service.error) return { error: "Не удалось проверить доступность услуги. Попробуйте ещё раз." };
    if (!service.data) return { error: "Эта услуга сейчас недоступна. Попробуйте позже." };
    const bookingId = String(form.get("booking_id") ?? "");
    const serviceId = service.data.id;
    const token = String(form.get("submission_key") ?? "");
    const insert = (withToken: boolean) => supabase.from("service_requests").insert({
      ...(validRequestId(bookingId) ? { booking_id: bookingId } : {}),
      ...(withToken ? { submission_key: token } : {}),
      user_id: userId, service_id: serviceId, quantity: Number(quantity), comment: comment.trim(),
      ...(requestedTime ? { requested_time: requestedTime } : {}),
    }).select(legacySchema ? "id,quantity,unit_price,total_amount" : "id,quantity,unit_price,total_amount,pricing_pending,requested_time").returns<Array<{ id: string; quantity: number; unit_price: number; total_amount: number; pricing_pending?: boolean; requested_time?: string | null }>>().single();
    const keyed = /^[a-f0-9]{32}$/.test(token);
    let result = await insert(keyed);
    if (keyed && result.error?.code === "PGRST204") result = await insert(false);
    if (keyed && result.error?.code === "23505") {
      const existing = await supabase.from("service_requests").select("id")
        .eq("user_id", userId).eq("service_id", service.data.id).eq("submission_key", token).maybeSingle();
      if (existing.data) return { savedId: existing.data.id };
    }
    if (result.error) return { error: requestError(result.error.code) };
    if (!result.data) return { error: "Не удалось подтвердить сохранение. Проверьте список заявок перед повторной отправкой." };
    revalidatePath("/requests", "layout");
    revalidatePath("/");
    revalidatePath("/services/pillow");
    revalidatePath("/services/[slug]", "page");
    return { savedId: result.data.id, savedQuantity: result.data.quantity,
      savedUnitPrice: result.data.unit_price == null ? undefined : Number(result.data.unit_price),
      savedTotal: result.data.total_amount == null ? undefined : Number(result.data.total_amount),
      savedPricingPending: result.data.pricing_pending, savedTime: result.data.requested_time,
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
    let current: { data: { user_id: string; status: string; requested_time?: string | null; service: unknown } | null; error: { code: string } | null } = await supabase.from("service_requests").select("user_id,status,requested_time,service:services(slug)").eq("id", row.id).maybeSingle();
    if (current.error && ["42703", "PGRST204"].includes(current.error.code)) {
      const legacy = await supabase.from("service_requests").select("user_id,status,service:services(slug)").eq("id", row.id).maybeSingle();
      current = { ...legacy, data: legacy.data ? { ...legacy.data, requested_time: null } : null };
    }
    if (current.error) return { error: requestError(current.error.code) };
    if (!current.data || (!staff && (current.data.user_id !== userId || current.data.status !== "pending"))) return { error: unavailable };
    const linkedService = current.data.service as unknown as { slug: string } | null;
    const serviceSlug = linkedService?.slug;
    if (!getServiceDefinition(serviceSlug ?? "")) return { error: unavailable };
    const time = String(form.get("requested_time") ?? current.data.requested_time?.slice(0, 5) ?? "");
    const detailError = validateServiceDetails(serviceSlug!, quantity, comment, time);
    if (detailError) return { error: detailError };
    const values: { quantity: number; comment: string; status?: string; requested_time?: string | null } = { quantity: Number(quantity), comment: comment.trim() };
    if (getServiceDefinition(serviceSlug!)?.timeLabel) values.requested_time = time;
    if (form.has("status")) {
      if (!staff) return { error: "Менять статус может только сотрудник." };
      const status = String(form.get("status"));
      if (!isRequestStatus(status)) return { error: "Выберите статус из списка." };
      values.status = status;
    }
    const result = await supabase.from("service_requests").update(values).eq("id", row.id).eq("updated_at", row.version).select("id").maybeSingle();
    if (result.error) return { error: requestError(result.error.code) };
    if (!result.data) return { error: unavailable };
    revalidatePath("/requests", "layout");
    revalidatePath("/");
    revalidatePath("/services/pillow");
    revalidatePath("/services/[slug]", "page");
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
    const current = await supabase.from("service_requests").select("user_id,status").eq("id", row.id).maybeSingle();
    if (current.error) return { error: requestError(current.error.code) };
    if (!current.data || (!staff && (current.data.user_id !== userId || current.data.status !== "pending"))) return { error: unavailable };
    const result = await supabase.from("service_requests").delete().eq("id", row.id).eq("updated_at", row.version).select("id").maybeSingle();
    if (result.error) return { error: requestError(result.error.code) };
    if (!result.data) return { error: unavailable };
    revalidatePath("/requests", "layout");
    revalidatePath("/");
    revalidatePath("/services/pillow");
    revalidatePath("/services/[slug]", "page");
    return { savedId: result.data.id, notice: "Заявка удалена." };
  } catch {
    return { error: "Не удалось подтвердить удаление. Обновите список и проверьте заявку." };
  }
}
