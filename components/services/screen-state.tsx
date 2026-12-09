import Link from "next/link";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { InfoCard } from "@/components/ui/info-card";

export function ScreenState({ state, home = false }: { state: string; home?: boolean }) {
  if (state === "loading") return <LoadingSpinner />;
  const content = state === "error"
      ? { title: "Не удалось загрузить данные", text: "Попробуйте ещё раз. Ваши действия не потеряются.", action: "Повторить" }
      : { title: home ? "Нет активного проживания" : "Услуг пока нет", text: home ? "Вы можете посмотреть доступные услуги отеля." : "Попробуйте обновить список или вернитесь на главную.", action: home ? "Посмотреть услуги" : "Обновить список" };
  const retryHref = home ? "/" : "/services";
  return (
    <section className={`screen-state screen-state-${state}`} aria-label={content.title}>
      <div role={state === "error" ? "alert" : undefined}>
        <InfoCard title={content.title} tone={state === "error" ? "danger" : "neutral"}>{content.text}</InfoCard>
      </div>
      <Link className="primary-action" href={home && state === "empty" ? "/services" : retryHref} prefetch={false}>{content.action}</Link>
      <Link className="secondary-action" href={home && state !== "empty" ? "/services" : "/"} prefetch={false}>{home && state !== "empty" ? "Посмотреть услуги" : "На главную"}</Link>
    </section>
  );
}
