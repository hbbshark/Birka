import Link from "next/link";
import { HomeIcon } from "./home-icon";
import { money } from "@/lib/requests";

export function StayCard({ total, hasPendingPrices = false }: { total?: number; hasPendingPrices?: boolean }) {
  return (
    <section className={`stay-card${total !== undefined ? " stay-card-with-total" : ""}`} aria-labelledby="stay-title">
      <div className="stay-card-content">
      <h2 id="stay-title" className="stay-label">Ваш номер</h2>
      <div className="room-row">
        <p className="room-number">312</p>
        <span className="floor-tag">3 этаж</span>
      </div>
      <div className="stay-details">
        <p className="stay-dates">12–16 октября · 2 гостя</p>
        <p className="stay-address">Санкт-Петербург · Садовая, 67</p>
      </div>
      <Link className="door-link" href="/door" prefetch={false}>
        <HomeIcon name="lock" />
        <span>Открыть дверь</span>
      </Link>
      </div>
      {total !== undefined && <div className="stay-total">
        <div><h3>К оплате при выезде</h3><p>{hasPendingPrices ? "Часть стоимости уточняется" : "За заказанные услуги"}</p></div>
        <strong className={hasPendingPrices ? "amount-pending" : undefined}>{hasPendingPrices ? total > 0 ? `от ${money(total)}` : "Уточняется" : money(total)}</strong>
      </div>}
    </section>
  );
}
