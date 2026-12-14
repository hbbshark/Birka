import Link from "next/link";
import { HomeIcon } from "@/components/home/home-icon";

export function BackHeader({ href, title }: { href: string; title: string }) {
  return <header className="catalog-header back-header">
    <Link href={href} aria-label="Назад"><HomeIcon name="chevron-right" /></Link>
    <h1>{title}</h1>
  </header>;
}
