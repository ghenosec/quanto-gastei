import type { VoiceProblem } from "./recognizer";

interface Message {
  title: string;
  help: string;
}

const COMMON: Record<VoiceProblem, Message> = {
  unsupported: { title: "O microfone do aplicativo não funciona neste navegador", help: "Use o microfone do teclado, logo abaixo." },
  insecure: { title: "Este endereço não permite o microfone", help: "O microfone só funciona em endereços que começam com https. O microfone do teclado funciona mesmo assim." },
  permission: {
    title: "O microfone está bloqueado",
    help: "Toque em Tentar de novo e, se o celular perguntar, escolha Permitir. Se não perguntar, use o microfone do teclado, logo abaixo.",
  },
  "no-microphone": { title: "Não encontrei o microfone", help: "Ele pode estar em uso por outro aplicativo ou ligação. Feche o outro aplicativo e tente de novo." },
  "no-speech": { title: "Não ouvi nada", help: "Aproxime o celular da boca, toque em Tentar de novo e fale logo em seguida." },
  offline: { title: "A fala precisa de internet", help: "O celular está sem conexão. Você pode digitar a despesa normalmente." },
  unavailable: { title: "O microfone não funcionou agora", help: "Use o microfone do teclado, logo abaixo, ou tente de novo." },
};

const APPLE: Partial<Record<VoiceProblem, Message>> = {
  "no-speech": { title: "Não ouvi nada", help: "Se você falou, o iPhone pode não ter ligado o microfone. Use o microfone do teclado, logo abaixo." },
};

export const voiceMessage = (problem: VoiceProblem, apple: boolean): Message => (apple && APPLE[problem]) || COMMON[problem];
