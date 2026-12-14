import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentStay } from "@/lib/stays";
import { requestContext } from "@/lib/requests-server";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { Door } from "./door";

async function Room() {
  const context = await requestContext();
  if (!context) redirect("/login");
  if (context.staff) redirect("/admin");
  const stay = await currentStay(context.supabase, context.userId).catch(() => undefined);
  if (!stay) redirect("/bookings");
  return <Door key={stay.id} stay={stay} />;
}

export default function DoorPage() {
  return <Suspense fallback={<LoadingSpinner />}><Room /></Suspense>;
}
