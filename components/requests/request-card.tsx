import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "@/components/home/home-icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { getServiceDefinition } from "@/lib/service-order";
import type { ServiceRequest } from "@/lib/requests";

const hotelTime = { timeZone: "Europe/Moscow" };
export function hotelDate(value: string) {
  const date = new Date(value);
  const day = new Intl.DateTimeFormat("ru", { ...hotelTime, day: "numeric", month: "short", year: "numeric" });
  const time = new Intl.DateTimeFormat("ru", { ...hotelTime, hour: "2-digit", minute: "2-digit" }).format(date);
  return { today: day.format(date) === day.format(new Date()), day: day.format(date), time };
}

export function expectedTime(request: ServiceRequest) {
  if (!request.expected_at) return "Время уточняется";
  const { today, day, time } = hotelDate(request.expected_at);
  return today ? time : day + ", " + time;
}

export function RequestHeader({ request, compact = false }: { request: ServiceRequest; compact?: boolean }) {
  const slug = request.service?.slug;
  const service = getServiceDefinition(slug ?? "");
  return <div className="guest-request-head">
    {service && <Image src={`/birka/${slug}.png`} width={72} height={72} alt="" />}
    <div><StatusBadge status={request.status} />
      <h2>{request.service?.name ?? service?.title ?? "Услуга отеля"}</h2>
      {compact && <p>{service?.quantityLabel && `${request.quantity} ${service.unit} · `}Номер {request.room_number}</p>}
    </div>
  </div>;
}

export function RequestCard({ request, page }: { request: ServiceRequest; page: number }) {
  const archived = request.status === "completed" || request.status === "cancelled";
  return <article className="request-card">
    <RequestHeader request={request} compact />
    <Link className="request-open" href={`/requests/${request.id}?tab=${archived ? "completed" : "active"}&page=${page}`}>
      <span>{archived ? "Подробнее" : (request.expected_at ? "Ожидаем до " : "") + expectedTime(request)}</span>
      <span className="sr-only"> — {request.service?.name}, заявка №{request.request_number ?? request.id.slice(0,8)}</span>
      <HomeIcon name="chevron-right" />
    </Link>
  </article>;
}
