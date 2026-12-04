import Image from "next/image";
import Link from "next/link";

const services = [
  { slug: "pillow", title: <>Дополнительная<br />подушка</>, label: "Дополнительная подушка" },
  { slug: "breakfast", title: <>Завтрак<br />в номер</>, label: "Завтрак в номер" },
  { slug: "linen", title: <>Замена<br />белья</>, label: "Замена белья" },
  { slug: "cleaning", title: <>Уборка<br />номера</>, label: "Уборка номера" },
];

export function ServiceShortcuts() {
  return (
    <div className="service-grid">
      {services.map((service) => (
        <Link key={service.slug} href={`/services/${service.slug}`} prefetch={false} className="service-shortcut" aria-label={service.label}>
          <Image
            className="service-illustration"
            src={`/birka/${service.slug}.png`}
            alt=""
            width={1254}
            height={1254}
            sizes="160px"
          />
          <span className="service-title">{service.title}</span>
        </Link>
      ))}
    </div>
  );
}
