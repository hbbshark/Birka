import Image from "next/image";
import Link from "next/link";
import { GlassSurface } from "@/components/ui/glass-surface";

export function AdminHeader({ profile = false }: { profile?: boolean }) {
  return <header className="catalog-header admin-header">
    <h1>{profile ? "Личный кабинет" : "Заявки гостей"}</h1>
    <GlassSurface as={Link} href={profile ? "/admin" : "/admin/account"} className={`icon-button admin-header-action${profile ? " admin-header-back" : ""}`} aria-label={profile ? "К заявкам гостей" : "Профиль администратора"}>
      <Image src={profile ? "/birka/admin-back.svg" : "/birka/admin-account.svg"} width={profile ? 8 : 21.5} height={profile ? 14.5 : 24} alt="" unoptimized />
    </GlassSurface>
  </header>;
}
