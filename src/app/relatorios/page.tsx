import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingNotice } from "@/components/page";
import { ReportsScreen } from "@/components/screens/reports";

export const metadata: Metadata = { title: "Relatórios" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingNotice />}>
      <ReportsScreen />
    </Suspense>
  );
}
