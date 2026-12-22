import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingNotice } from "@/components/page";
import { SettingsScreen } from "@/components/screens/settings";

export const metadata: Metadata = { title: "Ajustes" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingNotice />}>
      <SettingsScreen />
    </Suspense>
  );
}
