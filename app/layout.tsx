import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./stays.css";
import "../components/requests/guest.css";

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

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fcfcfc" };

export default function RootLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <html
      lang="ru"
      className={golos.variable}
      suppressHydrationWarning
    >
      <head><script dangerouslySetInnerHTML={{ __html: `try{if(window.frameElement?.getAttribute('data-birka-preview')==='iphone')document.documentElement.dataset.preview='iphone'}catch{}` }} /></head>
      <body>{children}{modal}</body>
    </html>
  );
}
