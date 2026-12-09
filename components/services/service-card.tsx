import Image from "next/image";
import Link from "next/link";

export function ServiceCard({ slug, lines }: { slug: string; lines: string[] }) {
  return (
    <Link href={`/services/${slug}`} scroll={false} prefetch={false} className="service-shortcut" aria-label={lines.join(" ")}>
      <Image className="service-illustration" src={`/birka/${slug}.png`} alt="" width={1254} height={1254} sizes="160px" />
      <span className="service-title">{lines.map((line, i) => <span key={line}>{i > 0 && <br />}{line}</span>)}</span>
    </Link>
  );
}
