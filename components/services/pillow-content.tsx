import { ServiceOrderContent } from "./service-order-content";
export function PillowContent({ searchParams }: { searchParams: Promise<{ state?: string; receipt?: string }> }) { return <ServiceOrderContent slug="pillow" searchParams={searchParams} />; }
