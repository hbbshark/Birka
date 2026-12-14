import { currentStay } from "@/lib/stays";
import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { ServiceOrderForm } from "./service-order-form";
import { getServiceDefinition } from "@/lib/service-order";
import { notFound } from "next/navigation";
import { ServiceSheetState } from "./service-sheet-state";
import { getServiceReceipt } from "@/lib/service-receipt";
import type { RequestActionState } from "@/lib/requests";

export type ServiceOrderSearch = Promise<{ state?: string; receipt?: string }>;

export async function ServiceOrderContent({ slug, searchParams }: { slug: string; searchParams: ServiceOrderSearch }) {
  const definition = getServiceDefinition(slug);
  if (!definition) notFound();
  const { state, receipt: receiptId } = await searchParams;
  let context;
  let receipt: RequestActionState | null = null;
  let noStay = false;
  let bookingId: string | undefined;
  let price = 0;
  let pricingMode: "fixed" | "free" | "on_request" = "fixed";
  let hasActiveRequest = false;
  let failed = false;
  let inactive = false;
  try {
    context = await requestContext();
    if (context) {
      if (receiptId !== undefined) {
        receipt = await getServiceReceipt(context.supabase, context.userId, slug, receiptId);
      } else {
        const [service, stay] = await Promise.all([
          context.supabase.from("services").select("id,price,pricing_mode").eq("slug", slug).eq("is_active", true).maybeSingle(),
          currentStay(context.supabase, context.userId),
        ]);
        let result: { data: { id: string; price: number; pricing_mode?: "fixed" | "free" | "on_request" } | null; error: { code: string } | null } = service;
        if (slug === "pillow" && result.error && ["42703", "PGRST204"].includes(result.error.code)) {
          const legacy = await context.supabase.from("services").select("id,price").eq("slug", "pillow").eq("is_active", true).maybeSingle();
          result = { ...legacy, data: legacy.data ? { ...legacy.data, pricing_mode: "fixed" } : null };
        }
        const { data, error } = result;
        price = Number(data?.price);
        pricingMode = data?.pricing_mode ?? "fixed";
        inactive = !error && !data;
        failed = !!error || !data || !Number.isFinite(price) || price < 0 || !["fixed", "free", "on_request"].includes(pricingMode);
        if (!failed) {
          noStay = stay === null;
          bookingId = stay?.id;
          const query = context.supabase.from("service_requests").select("id").eq("user_id", context.userId).eq("service_id", data!.id).in("status", ["pending", "in_progress", "paused"]);
          if (stay) {
            if (stay.code === "1001") query.or(`booking_id.eq.${stay.id},booking_id.is.null`);
            else query.eq("booking_id",stay.id);
          }
          const existing = await query.limit(1);
          failed = !!existing.error;
          hasActiveRequest = !!existing.data?.length;
        }
      }
    }
  } catch { failed = true; }
  if (receiptId !== undefined) {
    if (!context) redirect("/login");
    if (failed || !receipt) return <ServiceSheetState title={definition.title} message="Не удалось загрузить подтверждение. Проверьте раздел «Мои заявки» перед повторной отправкой." retry />;
    return <ServiceOrderForm slug={slug} unitPrice={receipt.savedUnitPrice!} pricingMode={receipt.savedPricingPending ? "on_request" : receipt.savedUnitPrice === 0 ? "free" : "fixed"} receipt={receipt} />;
  }
  if (noStay) return <ServiceSheetState title={definition.title} message="Сначала добавьте бронирование на главной." />;
  if (failed) return <ServiceSheetState title={definition.title} retry message={inactive ? "Сейчас эту услугу нельзя заказать. Попробуйте позже." : "Не удалось проверить доступность услуги. Попробуйте ещё раз. Заявка не отправлена."} />;
  if (!context) redirect("/login");
  return <ServiceOrderForm slug={slug} bookingId={bookingId} unitPrice={price} pricingMode={pricingMode} hasActiveRequest={hasActiveRequest} demo={slug === "pillow" && (state === "success" || state === "error") ? state : undefined} />;
}

