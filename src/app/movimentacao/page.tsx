import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingNotice } from "@/components/page";
import { DetailScreen } from "@/components/screens/detail";

export const metadata: Metadata = { title: "Movimentação" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingNotice />}>
      <DetailScreen />
    </Suspense>
  );
}
