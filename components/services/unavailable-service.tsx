import { ServiceOrderContent, type ServiceOrderSearch } from "./service-order-content";
export async function UnavailableService({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: ServiceOrderSearch }) {
  const { slug } = await params;
  return <ServiceOrderContent slug={slug} searchParams={searchParams} />;
}
