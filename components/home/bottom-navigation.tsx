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

export function BottomNavigation({ activeTab = "home" }: { activeTab?: "home" | "services" | "requests" | "account" }) {
  return (
    <GlassSurface as="nav" className="bottom-navigation" aria-label="Основная навигация">
      {items.map((item) => {
        const active = item.icon === activeTab;
        const icon = item.icon === "home" && !active ? "home-inactive" : item.icon === "services" && active ? "services-active" : item.icon;
        return (
        <Link key={item.href} href={item.href} prefetch={false} className={`navigation-link${active && (activeTab === "requests" || activeTab === "account") ? " navigation-link-active" : ""}`} aria-label={item.label} aria-current={active ? "page" : undefined}>
          {active && (activeTab === "home" || activeTab === "services") && <Image className="active-indicator" src={activeTab === "services" ? "/birka/services-indicator.svg" : "/birka/active-indicator.svg"} width={activeTab === "services" ? 61.8396 : 61.25} height={activeTab === "services" ? 61.8396 : 61.3205} alt="" unoptimized />}
          <HomeIcon name={icon} />
        </Link>
      ); })}
    </GlassSurface>
  );
}
