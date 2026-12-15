import type { Stay } from "@/lib/stays";
import { HomeIcon } from "./home-icon";
import { money } from "@/lib/requests";
import { roomFloor } from "@/lib/room";

export function StayCard({ stay, profileRoom, total, hasPendingPrices = false }: { stay?: Stay; profileRoom: string; total?: number; hasPendingPrices?: boolean }) {
  const room = stay?.room_number.trim() || profileRoom?.trim() || "";
  const floor = roomFloor(room, stay?.floor);
  return (
    <section className={`stay-card${total !== undefined ? " stay-card-with-total" : ""}`} aria-labelledby="stay-title">
      <div className="stay-card-content">
      <h2 id="stay-title" className="stay-label">Ваш номер</h2>
      <div className="room-row">
        <p className="room-number">{room || "—"}</p>
        {floor !== undefined && <span className="floor-tag">{floor} этаж</span>}
      </div>
      <div className="stay-details">
        <p className="stay-dates">{stay?.dates.replace(/ \d{4}$/, "") ?? "12–16 октября"} · {stay?.guests ?? 2} {stay?.guests === 1 ? "гость" : (stay?.guests ?? 2) < 5 ? "гостя" : "гостей"}</p>
        <p className="stay-address">{stay?.city ?? "Санкт-Петербург"} · {stay?.address ?? "Садовая, 67"}</p>
      </div>
      {/* Each entry must fetch current booking state, never restore a cached inspection. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="door-link" href="/door">
        <HomeIcon name="lock" />
        <span>Открыть дверь</span>
      </a>
      </div>
      {total !== undefined && <div className="stay-total">
        <div><h3>К оплате при выезде</h3><p>{hasPendingPrices ? "Часть стоимости уточняется" : "За заказанные услуги"}</p></div>
        <strong className={hasPendingPrices ? "amount-pending" : undefined}>{hasPendingPrices ? total > 0 ? `от ${money(total)}` : "Уточняется" : money(total)}</strong>
      </div>}
    </section>
  );
}
