import Image from "next/image";
import { getServiceDefinition } from "@/lib/service-order";
import type { ServiceRequest } from "@/lib/requests";
export type AdminRequest = Pick<ServiceRequest, "id" | "request_number" | "room_number" | "quantity" | "comment" | "status" | "updated_at" | "requested_time" | "expected_at" | "service"> & {
  guest: { display_name: string } | null;
};

const labels = { in_progress:"В процессе", paused:"Приостановлено", completed:"Исполнено", cancelled:"Отменен", pending:"В обработке" };

export function Summary({ item, intake = false }: { item: AdminRequest; intake?: boolean }) {
  const slug = item.service?.slug;
  const definition = getServiceDefinition(slug ?? "");
  const unit = definition?.unit === "компл." ? (item.quantity === 1 ? "комплект" : item.quantity < 5 ? "комплекта" : "комплектов") : definition?.unit;
  const deadline = item.expected_at ? "Исполнить до " + new Intl.DateTimeFormat("ru", {timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"}).format(new Date(item.expected_at))
    : item.requested_time ? "Желаемое время " + item.requested_time.slice(0,5) : "Время уточняется";
  return <>
    <div className="staff-service">
      {definition && <Image src={`/birka/${slug}.png`} width={intake ? 72 : 64} height={intake ? 72 : 64} alt="" draggable={false} />}
      <div>
        {!intake && <span className={"request-status staff-" + item.status}>{labels[item.status]}</span>}
        <h2>{item.service?.name ?? "Услуга отеля"}</h2>
        <p>{item.guest?.display_name || "Гость"} · Номер {item.room_number}</p>
      </div>
    </div>
    <div className="staff-deadline">{unit && <span>{item.quantity} {unit}{!intake && " · "}</span>}<strong>{deadline}</strong></div>
    {(intake || item.comment) && <div>{intake && <strong>Комментарий</strong>}<p className={item.comment ? "request-comment" : "muted-text"}>{item.comment || "Без комментария"}</p></div>}
  </>;
}
