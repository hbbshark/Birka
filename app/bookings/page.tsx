import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { stays } from "@/lib/stays";
import { Bookings } from "./bookings";
import { BackHeader } from "@/components/ui/back-header";
import { LoadingSpinner } from "@/components/ui/loading-spinner";

async function Content({searchParams}: PageProps<"/bookings">) {
  const context = await requestContext();
  if (!context) redirect("/login");
  if (context.staff) redirect("/admin");
  const list = await stays(context.supabase, context.userId).catch(() => undefined);
  const {view} = await searchParams;
  if (!list) return <><BackHeader href="/" title="Бронирования" /><p>Не удалось загрузить бронирования. Попробуйте позже.</p></>;
  return <Bookings key={String(view)} list={list} view={String(view)} />;
}

export default function Page(props: PageProps<"/bookings">) {
  return <main className="catalog-page design-page booking-list">
    <Suspense fallback={<LoadingSpinner />}><Content {...props} /></Suspense>
  </main>;
}
