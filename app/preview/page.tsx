import type { Metadata } from "next";
import { Suspense } from "react";
import { PhoneMockup } from "./phone-mockup";
import { previewScreenPath } from "@/lib/desktop-preview";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import styles from "./preview.module.css";

export const metadata: Metadata = {
  title: "Birka — предпросмотр на iPhone",
  robots: { index: false, follow: false },
};

type Search = Promise<{ screen?: string | string[] }>;

async function PreviewScreen({ searchParams }: { searchParams: Search }) {
  const { screen } = await searchParams;
  return <PhoneMockup initialPath={previewScreenPath(screen)} />;
}

export default function PreviewPage({ searchParams }: { searchParams: Search }) {
  return <Suspense fallback={<main className={styles.stage}><LoadingSpinner label="Загружаем Birka" /></main>}><PreviewScreen searchParams={searchParams} /></Suspense>;
}
