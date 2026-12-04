import Image from "next/image";
import Link from "next/link";
import { GlassSurface } from "@/components/ui/glass-surface";
import { HomeIcon, type HomeIconName } from "./home-icon";

const items: { href: string; label: string; icon: HomeIconName }[] = [
  { href: "/", label: "Главная", icon: "home" },
  { href: "/services", label: "Услуги", icon: "services" },
  { href: "/requests", label: "Заявки", icon: "requests" },
  { href: "/chat", label: "Чат", icon: "chat" },
  { href: "/account", label: "Профиль", icon: "account" },
];

export function BottomNavigation() {
  return (
    <GlassSurface as="nav" className="bottom-navigation" aria-label="Основная навигация">
      {items.map((item) => (
        <Link key={item.href} href={item.href} prefetch={false} className="navigation-link" aria-label={item.label} aria-current={item.href === "/" ? "page" : undefined}>
          {item.href === "/" && <Image className="active-indicator" src="/birka/active-indicator.svg" width={61.25} height={61.3205} alt="" unoptimized />}
          <HomeIcon name={item.icon} />
        </Link>
      ))}
    </GlassSurface>
  );
}
