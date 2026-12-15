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

export function BottomNavigation({ activeTab = "home" }: { activeTab?: "home" | "services" | "requests" | "account" | "chat" }) {
  return (
    <GlassSurface as="nav" className="bottom-navigation" aria-label="Основная навигация">
      {items.map((item) => {
        const active = item.icon === activeTab;
        const icon = active && item.icon === "chat" ? "chat-active" : item.icon === "home" && !active ? "home-inactive" : active && item.icon === "services" ? "services-active" : active && item.icon === "requests" ? "requests-active" : active && item.icon === "account" ? "account-active" : item.icon;
        return (
        <Link key={item.href} href={item.href} prefetch={false} className="navigation-link" aria-label={item.label} aria-current={active ? "page" : undefined}>
          {active && <Image className="active-indicator" src={activeTab === "home" ? "/birka/active-indicator.svg" : `/birka/${activeTab}-indicator.svg`} width={activeTab === "account" || activeTab === "chat" ? 60 : activeTab === "services" ? 61.8396 : 61.25} height={activeTab === "services" ? 61.8396 : activeTab === "home" ? 61.3205 : 62.5} alt="" unoptimized />}
          <HomeIcon name={icon} />
        </Link>
      ); })}
    </GlassSurface>
  );
}
