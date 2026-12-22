"use client";

import { Mic } from "lucide-react";
import type { ComponentProps } from "react";
import { startVoice } from "@/voice/session";
import { ButtonLink } from "./ui/button";

/** Liga o microfone no próprio toque e abre a tela de fala. */
export const VoiceLink = (props: Omit<ComponentProps<typeof ButtonLink>, "href" | "onClick" | "children">) => (
  <ButtonLink
    href="/falar/"
    onClick={(event) => {
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey) startVoice();
    }}
    {...props}
  >
    <Mic aria-hidden />
    Falar despesa
  </ButtonLink>
);
