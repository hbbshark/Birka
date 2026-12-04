import Link from "next/link";

export function ScreenState({ state, home = false }: { state: string; home?: boolean }) {
  const content = state === "loading"
    ? { title: "Загружаем данные", text: "Ещё немного — всё будет готово.", action: "Показать данные" }
    : state === "error"
      ? { title: "Не удалось загрузить данные", text: "Попробуйте ещё раз. Ваши действия не потеряются.", action: "Повторить" }
      : { title: home ? "Нет активного проживания" : "Услуг пока нет", text: home ? "Вы можете посмотреть доступные услуги отеля." : "Попробуйте обновить список или вернитесь на главную.", action: home ? "Посмотреть услуги" : "Обновить список" };
  const retryHref = home ? "/" : "/services";
  return (
    <section className={`screen-state screen-state-${state}`} aria-label={content.title}>
      <div role={state === "loading" ? "status" : state === "error" ? "alert" : undefined}>
        <h2>{content.title}</h2><p>{content.text}</p>
      </div>
      {state === "loading" && <div className="state-skeletons" aria-hidden="true"><div /><div /><div /></div>}
      <Link className="primary-action" href={home && state === "empty" ? "/services" : retryHref} prefetch={false}>{content.action}</Link>
      <Link className="secondary-action" href={home && state !== "empty" ? "/services" : "/"} prefetch={false}>{home && state !== "empty" ? "Посмотреть услуги" : "На главную"}</Link>
    </section>
  );
}
