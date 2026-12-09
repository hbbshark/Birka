export type AuthState = { error?: string; notice?: string };

export function normalizeContactPhone(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const input = value.trim();
  if (!input || input.length > 40 || !/^\+?[\d\s()-]+$/.test(input)) return undefined;
  let digits = input.replace(/\D/g, "");
  if (!input.startsWith("+")) {
    if (digits.length === 10) digits = `7${digits}`;
    else if (digits.length === 11 && digits.startsWith("8")) digits = `7${digits.slice(1)}`;
  }
  return /^[1-9]\d{9,14}$/.test(digits) ? `+${digits}` : undefined;
}

export function validateCredentials(email: string, password: string, name?: string): string | undefined {
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Введите корректный email.";
  }
  if (password.length < 8 || password.length > 128) return "Пароль должен содержать от 8 до 128 символов.";
  if (name !== undefined && (!name.trim() || name.trim().length > 80)) return "Введите имя длиной от 1 до 80 символов.";
}

export function authError(code?: string): string {
  switch (code) {
    case "invalid_credentials": return "Не удалось войти. Проверьте email и пароль.";
    case "email_not_confirmed": return "Подтвердите email по ссылке из письма, затем войдите.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit": return "Слишком много попыток. Подождите немного и попробуйте снова.";
    case "weak_password": return "Этот пароль слишком простой. Выберите более надёжный.";
    case "signup_disabled": return "Регистрация сейчас отключена. Обратитесь к администратору.";
    default: return "Не удалось выполнить запрос. Попробуйте ещё раз позже.";
  }
}
