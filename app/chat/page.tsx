import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { redirect, notFound } from "next/navigation";
import { requestContext } from "@/lib/requests-server";
import { validRequestId } from "@/lib/requests";
import { getServiceDefinition } from "@/lib/service-order";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { GlassSurface } from "@/components/ui/glass-surface";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { InfoCard } from "@/components/ui/info-card";
import { BackHeader } from "@/components/ui/back-header";
import { Conversation } from "./conversation";
import "./chat.css";

import { provider } from "@/lib/assistant.mjs";
type Props = {searchParams: Promise<{request?:string; guest?:string;llm?:string}>};
type Order = {
  user_id:string; request_number:number; room_number:string; quantity:number; expected_at:string|null;
  guest:{display_name:string}; service:{name:string;slug:string};status:string;
};

async function Chat({searchParams}:Props) {
  const ctx = await requestContext().catch(()=>undefined);
  if (ctx === null) redirect("/login");
  if (!ctx) return <InfoCard title="Не удалось открыть чат">Обновите страницу</InfoCard>;
  const {request,guest,llm} = await searchParams;
  const {staff,supabase} = ctx;
  if (staff && !request && !guest) {
    const {data} = await supabase.from("support_inbox").select("guest_id,display_name").order("last_id",{ascending:false});
    return <main className="catalog-page design-page"><BackHeader href="/admin?tab=active" title="Поддержка"/>
      {data?.map(row=><Link className="secondary-action" key={row.guest_id} href={"/chat?guest="+row.guest_id}>{row.display_name}</Link>)}
      {!data?.length && <InfoCard title={data ? "Здесь появятся обращения" : "Чат недоступен"}>{data ? "Гости пока не писали в поддержку." : "Проверьте подключение к базе."}</InfoCard>}
    </main>;
  }
  let order: Order|null = null;
  let name = "Поддержка";
  let owner = ctx.userId;
  if (staff && request) {
    if (!validRequestId(request)) notFound();
    const result = await supabase.from("service_requests")
      .select("user_id,request_number,quantity,room_number,status,expected_at,guest:profiles(display_name),service:services(name,slug)")
      .eq("id",request).single<Order>();
    order=result.data;
    if (!order) notFound();
    name=order.guest.display_name;
    owner=order.user_id;
  } else if (staff && guest) {
    if (!validRequestId(guest)) notFound();
    const {data}=await supabase.from("support_inbox").select("display_name").eq("guest_id",guest).maybeSingle();
    if (!data) notFound();
    name=data.display_name;
    owner=guest;
  }
  const unit=order && getServiceDefinition(order.service.slug)?.unit;
  const back=order ? "/admin?tab="+(["completed","cancelled"].includes(order.status)?"completed":"active") : "/chat";
  return <main className={"conversation "+(staff?"operator":"visitor")}>
    <header>
      {staff && <GlassSurface as={Link} href={back} className="icon-button" aria-label="Назад"><Image src="/birka/admin-back.svg" alt="" width={8} height={14.5} unoptimized/></GlassSurface>}
      <h1>{name}</h1>
      {order && <p>{unit && order.quantity+" "+unit+" · "}Номер {order.room_number}</p>}
      {!staff && <details><summary aria-label="Телефон отеля" className="icon-button glass-surface"><Image src="/birka/chat-call.svg" width={18.897} height={18.897} alt="" unoptimized/></summary>
        <p>{process.env.BIRKA_SUPPORT_PHONE ? <a href={"tel:"+process.env.BIRKA_SUPPORT_PHONE}>Позвонить в отель</a> : "Телефон отеля пока не указан"}</p></details>}
    </header>
    {order && <section className="chat-order">
      <Image src={"/birka/"+order.service.slug+".png"} width={48} height={48} alt=""/>
      <div><h2>{order.service.name}</h2><p>Заявка №{order.request_number} · {order.expected_at ? "До "+new Date(order.expected_at).toLocaleTimeString("ru",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"}) : "Время уточняется"}</p></div>
    </section>}
    <Conversation key={owner+(request??"")+(llm??"")} enabled={!staff && !!provider()}
      demo={!staff && ["loading","error","timeout"].includes(llm??"") ? llm : undefined}
      thread={{staff,guest:owner,request:staff ? request??null : null}}/>
    {!staff && <BottomNavigation activeTab="chat"/>}
  </main>;
}

export default function Page(props:Props) {
  return <Suspense fallback={<LoadingSpinner label="Загружаем чат"/>}><Chat {...props}/></Suspense>;
}
