export const requestStatuses = {
  pending: "В обработке",
  in_progress: "В работе",
  paused: "Приостановлено",
  completed: "Исполнено",
  cancelled: "Отменен",
} as const;

export type RequestStatus = keyof typeof requestStatuses;
export type RequestActionState = { error?: string; notice?: string; savedId?: string; savedQuantity?: number; savedUnitPrice?: number; savedTotal?: number; savedPricingPending?: boolean; savedTime?: string | null };
export type ServiceRequest = {
  id: string;
  expected_at?: string | null;
  request_number?: number;
  room_number: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  pricing_pending?: boolean;
  requested_time?: string | null;
  comment: string;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
  service: { name: string; slug?: string } | null;
};

export function validRequestId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function validateRequest(quantity: string, comment: string): string | undefined {
  if (!/^[1-9]$/.test(quantity)) return "Выберите количество от 1 до 9.";
  // PostgreSQL char_length counts Unicode code points, not UTF-16 code units.
  if (Array.from(comment).length > 500) return "Комментарий должен быть не длиннее 500 символов.";
}

export function isRequestStatus(value: string): value is RequestStatus {
  return Object.hasOwn(requestStatuses, value);
}

export function money(value: number | string) {
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(value));
}

export function requestError(code?: string) {
  if (code === "23514" || code === "23502" || code === "22P02") return "Проверьте количество и комментарий: количество от 1 до 9, комментарий до 500 символов.";
  if (code === "42501") return "Нет доступа к этой операции. Возможно, заявка уже принята в работу.";
  if (code === "23503") return "Услуга или профиль больше недоступны. Обновите страницу.";
  return "Не удалось сохранить изменения. Проверьте соединение и попробуйте снова.";
}
