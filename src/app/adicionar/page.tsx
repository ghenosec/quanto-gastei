import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingNotice } from "@/components/page";
import { EditorScreen } from "@/components/screens/editor";

export const metadata: Metadata = { title: "Adicionar" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingNotice />}>
      <EditorScreen />
    </Suspense>
  );
}
