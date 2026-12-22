import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingNotice } from "@/components/page";
import { VoiceScreen } from "@/components/screens/voice";

export const metadata: Metadata = { title: "Falar despesa" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingNotice />}>
      <VoiceScreen />
    </Suspense>
  );
}
