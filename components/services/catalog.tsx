import { serviceGroups } from "@/lib/services";
import { BottomNavigation } from "@/components/home/bottom-navigation";
import { ServiceCard } from "./service-card";

export function Catalog() {
  return (
    <>
      <main className="catalog-page">
        <header className="catalog-header"><h1>Услуги отеля</h1></header>
        <div className="catalog-groups">
          {serviceGroups.map(group => <section key={group.title} className="catalog-group" aria-label={group.title}>
            <h2>{group.title}</h2>
            <div className="service-grid">{group.services.map(service => <ServiceCard key={service.slug} {...service} />)}</div>
          </section>)}
        </div>
      </main>
      <BottomNavigation activeTab="services" />
    </>
  );
}
