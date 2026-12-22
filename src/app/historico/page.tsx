import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingNotice } from "@/components/page";
import { HistoryScreen } from "@/components/screens/history";

export const metadata: Metadata = { title: "Histórico" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingNotice />}>
      <HistoryScreen />
    </Suspense>
  );
}
