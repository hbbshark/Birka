export type ServiceDefinition = {
  title: string; quantityLabel?: string; unit?: string; timeLabel?: string;
  initialTime?: string; commentLabel: string; placeholder: string; requiredComment?: boolean;
  availability?: boolean; pendingText: string;
};

export const serviceDefinitions: Record<string, ServiceDefinition> = {
  pillow: { title: "Дополнительная подушка", quantityLabel: "Количество", unit: "шт.", commentLabel: "Комментарий", placeholder: "Например: нужна подушка помягче", availability: true, pendingText: "Ищем для вас подушку" },
  blanket: { title: "Дополнительное одеяло", quantityLabel: "Количество", unit: "шт.", commentLabel: "Комментарий", placeholder: "Например: оставьте у двери", availability: true, pendingText: "Ищем для вас одеяло" },
  linen: { title: "Замена белья", quantityLabel: "Комплекты", unit: "компл.", commentLabel: "Комментарий", placeholder: "Например: поменяйте бельё на обеих кроватях", availability: true, pendingText: "Готовим свежее бельё" },
  towels: { title: "Замена полотенец", quantityLabel: "Комплекты", unit: "компл.", commentLabel: "Комментарий", placeholder: "Например: нужны два больших полотенца", availability: true, pendingText: "Готовим свежие полотенца" },
  cleaning: { title: "Уборка номера", timeLabel: "Когда удобно", initialTime: "10:00", commentLabel: "Комментарий", placeholder: "Например: буду вне номера до 16:00", availability: true, pendingText: "Готовимся к уборке номера" },
  toiletries: { title: "Пополнить косметику", commentLabel: "Комментарий", placeholder: "Например: шампунь и гель для душа", availability: true, pendingText: "Готовим косметику для вас" },
  wifi: { title: "Помощь с Wi-Fi", commentLabel: "Уточните проблему", placeholder: "Например: телефон не подключается к сети", requiredComment: true, pendingText: "Готовимся помочь с Wi-Fi" },
  breakfast: { title: "Завтрак в номер", timeLabel: "К какому времени", initialTime: "10:00", quantityLabel: "Порции", unit: "порц.", commentLabel: "Комментарий", placeholder: "Например: завтрак без молочных продуктов", pendingText: "Готовим завтрак для вас" },
  minibar: { title: "Пополнить мини-бар", commentLabel: "Комментарий", placeholder: "Например: две бутылки воды", availability: true, pendingText: "Готовим заказ в мини-бар" },
  early: { title: "Ранний заезд", timeLabel: "Желаемое время заезда", initialTime: "10:00", commentLabel: "Комментарий", placeholder: "Например: приедем ранним поездом", pendingText: "Уточняем возможность раннего заезда" },
  late: { title: "Поздний выезд", timeLabel: "Желаемое время выезда", initialTime: "19:00", commentLabel: "Комментарий", placeholder: "Например: вылет вечером", pendingText: "Уточняем возможность позднего выезда" },
};

export function getServiceDefinition(slug: string): ServiceDefinition | undefined {
  return Object.hasOwn(serviceDefinitions, slug) ? serviceDefinitions[slug] : undefined;
}

export function validateServiceDetails(slug: string, quantity: string, comment: string, time: string) {
  const service = getServiceDefinition(slug);
  if (!service) return "Выберите услугу из каталога.";
  if (!/^[1-6]$/.test(quantity) || (!service.quantityLabel && quantity !== "1")) return "Проверьте количество для выбранной услуги.";
  if (Array.from(comment).length > 500) return "Комментарий должен быть не длиннее 500 символов.";
  if (service.requiredComment && !comment.trim()) return `Заполните поле «${service.commentLabel}».`;
  if (service.timeLabel) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "Выберите корректное время.";
    if (slug === "cleaning" && (time < "08:00" || time > "22:00")) return "Уборка доступна с 8:00 до 22:00.";
  } else if (time) return "Для этой услуги время не требуется.";
}
