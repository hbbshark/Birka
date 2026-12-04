import { homeServices } from "@/lib/services";
import { ServiceCard } from "@/components/services/service-card";

export function ServiceShortcuts() {
  return <div className="service-grid">{homeServices.map(service => <ServiceCard key={service.slug} {...service} />)}</div>;
}
