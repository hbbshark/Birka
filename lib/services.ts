export const serviceGroups = [
  { title: "Уборка и обслуживание", services: [
    { slug: "cleaning", lines: ["Уборка", "номера"] },
    { slug: "linen", lines: ["Замена", "белья"] },
    { slug: "towels", lines: ["Замена полотенец"] },
    { slug: "toiletries", lines: ["Пополнить", "косметику"] },
  ] },
  { title: "Комфорт", services: [
    { slug: "blanket", lines: ["Дополнительное", "одеяло"] },
    { slug: "pillow", lines: ["Дополнительная", "подушка"] },
    { slug: "wifi", lines: ["Помощь", "с Wi-Fi"] },
  ] },
  { title: "Еда и напитки", services: [
    { slug: "breakfast", lines: ["Завтрак", "в номер"] },
    { slug: "minibar", lines: ["Пополнить", "мини-бар"] },
  ] },
  { title: "Проживание", services: [
    { slug: "early", lines: ["Ранний", "заезд"] },
    { slug: "late", lines: ["Поздний", "выезд"] },
  ] },
];

export const homeServices = ["pillow", "breakfast", "linen", "cleaning"].map(
  slug => serviceGroups.flatMap(group => group.services).find(service => service.slug === slug)!,
);
