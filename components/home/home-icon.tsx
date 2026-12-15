import Image from "next/image";

const icons = {
  home: [23.25, 23.3206],
  services: [23.8396, 23.8396],
  requests: [23.25, 24.5],
  "chat-active": [25.4524, 24.4988],
  chat: [25.4524, 24.4988],
  account: [22, 24.5],
  "account-active": [22, 24.5],
  "requests-active": [23.25, 24.5],
  lock: [15.5, 19.5],
  "switch-booking": [17.5, 17.5],
  "chevron-right": [8, 14.5],
  "home-inactive": [23.25, 23.3206],
  "services-active": [23.8396, 23.8396],
  minus: [17.5, 17.5],
  plus: [17.5, 17.5],
  close: [15.5, 15.5],
} as const;

export type HomeIconName = keyof typeof icons;

export function HomeIcon({ name }: { name: HomeIconName }) {
  const [width, height] = icons[name];
  return (
    <span className="icon-slot" aria-hidden="true">
      <Image src={`/birka/${name}.svg`} alt="" width={width} height={height} unoptimized />
    </span>
  );
}
