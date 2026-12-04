import Link from "next/link";
import { HomeIcon } from "./home-icon";

export function StayCard() {
  return (
    <section className="stay-card" aria-labelledby="stay-title">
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
    </section>
  );
}
