import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { PillowForm } from "./pillow-form";
import { ServiceSheetState } from "./service-sheet-state";

type Search = Promise<{ state?: string }>;

export async function PillowContent({ searchParams }: { searchParams: Search }) {
  const { state } = await searchParams;
  let context;
  let price = 0;
  let hasActiveRequest = false;
  let failed = false;
  let inactive = false;
  try {
    context = await requestContext();
    if (context) {
      const { data, error } = await context.supabase.from("services").select("id,price").eq("slug", "pillow").eq("is_active", true).maybeSingle();
      price = Number(data?.price);
      inactive = !error && !data;
      failed = !!error || !data || !Number.isFinite(price) || price < 0;
      if (!failed) {
        const existing = await context.supabase.from("service_requests").select("id").eq("user_id", context.userId).eq("service_id", data!.id).in("status", ["pending", "in_progress", "paused"]).limit(1);
        failed = !!existing.error;
        hasActiveRequest = !!existing.data?.length;
      }
    }
  } catch { failed = true; }
  if (failed) return <ServiceSheetState retry message={inactive ? "Сейчас дополнительные подушки недоступны для заказа. Попробуйте позже." : "Не удалось проверить доступность услуги. Попробуйте ещё раз. Заявка не отправлена."} />;
  if (!context) redirect("/login");
  if (state === "success" || state === "error") return <PillowForm unitPrice={price} demo={state} />;
  return <PillowForm unitPrice={price} hasActiveRequest={hasActiveRequest} />;
}

