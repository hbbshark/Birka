import { Suspense } from "react";
import { createHash } from "node:crypto";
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
  // Display only. This is never sent to a lock or used as a credential.
  const demoCode = String(createHash("sha256").update(stay.id).digest().readUInt32BE() % 10000).padStart(4, "0");
  return <Door key={stay.id} stay={stay} demoCode={demoCode} />;
}

export default function DoorPage() {
  return <Suspense fallback={<LoadingSpinner />}><Room /></Suspense>;
}
