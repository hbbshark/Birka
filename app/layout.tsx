import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const golos = localFont({
  src: "../public/birka/fonts/GolosText.ttf",
  variable: "--font-golos",
  weight: "400 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Birka — ваш отдых в отеле",
  description: "Информация о проживании и услуги отеля Birka.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ru"
      className={golos.variable}
    >
      <body>{children}</body>
    </html>
  );
}
