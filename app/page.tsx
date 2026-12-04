import Link from "next/link";
import { Suspense } from "react";
import { HomeState } from "@/components/services/home-state";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { HomeIcon } from "@/components/home/home-icon";
import { ServiceShortcuts } from "@/components/home/service-shortcuts";
import { StayCard } from "@/components/home/stay-card";

export default function Home() {
  return (
    <Suspense><HomeState>
      <main className="home-page">
        <h1 className="welcome">Добро пожаловать,<br />Имя</h1>
        <StayCard />
        <Link className="booking-link" href="/bookings" prefetch={false}>
          <HomeIcon name="switch-booking" />
          <span>Сменить бронирование</span>
        </Link>
        <section className="services-section" aria-labelledby="services-title">
          <Link className="services-heading" href="/services" prefetch={false}>
            <h2 id="services-title">Услуги</h2>
            <HomeIcon name="chevron-right" />
          </Link>
          <ServiceShortcuts />
        </section>
      </main>
      <BottomNavigation />
    </HomeState></Suspense>
  );
}
