"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { InfoCard } from "@/components/ui/info-card";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { ServiceSheet } from "./service-sheet";
import { useSheetNavigation } from "./sheet-navigation";

export function ServiceSheetState({ title = "Дополнительная подушка", loading = false, retry = false, message = "Сейчас эту услугу нельзя заказать в приложении." }: { title?: string; loading?: boolean; retry?: boolean; message?: string }) {
  const router = useRouter();
  const { close, intercepted } = useSheetNavigation();
  const [pending, startTransition] = useTransition();
  return <ServiceSheet title={title}>
    {loading || pending ? <LoadingSpinner label="Загружаем услугу" /> : <div className="sheet-unavailable">
      <div role="alert"><InfoCard title="Услуга недоступна к заказу" tone="danger">{message}</InfoCard></div>
      {retry && <button className="primary-action" onClick={() => startTransition(() => router.refresh())}>Попробовать снова</button>}
      <button className={retry ? "secondary-action" : "primary-action"} onClick={close}>{intercepted ? "Закрыть" : "Вернуться к услугам"}</button>
    </div>}
  </ServiceSheet>;
}
