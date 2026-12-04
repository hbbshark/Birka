import type { Metadata } from "next";
import Image from "next/image";
import styles from "./preview.module.css";

export const metadata: Metadata = {
  title: "Birka — предпросмотр на iPhone",
  robots: { index: false, follow: false },
};

export default function PreviewPage() {
  return (
    <main className={styles.stage} aria-label="Предпросмотр Birka на iPhone">
      <div className={styles.deviceViewport}>
      <div className={styles.phone}>
        <div className={styles.sideButtons} aria-hidden="true"><i /><i /><i /><i /></div>
        <div className={styles.screen}>
          <iframe className={styles.app} src="/" title="Приложение Birka — интерактивный экран iPhone" />
          <div className={styles.statusBar} aria-hidden="true">
            <span className={styles.time}>9:41</span>
            <div className={styles.indicators}>
              <Image src="/birka/preview/cellular.svg" alt="" width={18.7167} height={11.9187} unoptimized />
              <Image src="/birka/preview/wifi.svg" alt="" width={16.7102} height={12.018} unoptimized />
              <Image src="/birka/preview/battery.svg" alt="" width={27.2877} height={12.6728} unoptimized />
            </div>
          </div>
          <div className={styles.island} aria-hidden="true"><span /></div>
          <div className={styles.homeIndicator} aria-hidden="true" />
        </div>
      </div>
      </div>
    </main>
  );
}
