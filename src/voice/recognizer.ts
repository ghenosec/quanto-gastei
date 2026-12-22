/**
 * Reconhecimento de voz do navegador (Web Speech API). Só transforma fala em texto;
 * entender a frase é trabalho de interpret.ts. Trocar este serviço por outro exige
 * apenas uma função com a mesma assinatura de `listen`.
 */

interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  readonly length: number;
  readonly isFinal: boolean;
  [index: number]: SpeechAlternative;
}
interface SpeechResultEvent {
  results: { readonly length: number; [index: number]: SpeechResult };
}
interface SpeechRecognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognizerConstructor = new () => SpeechRecognizer;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognizerConstructor;
    webkitSpeechRecognition?: SpeechRecognizerConstructor;
  }
}

export type VoiceProblem =
  | "unsupported"
  | "permission"
  | "no-microphone"
  | "no-speech"
  | "offline"
  | "unavailable";

export const VOICE_MESSAGES: Record<VoiceProblem, { title: string; help: string }> = {
  unsupported: {
    title: "Este navegador não entende a fala",
    help: "Você pode escrever a frase abaixo ou digitar a despesa.",
  },
  permission: {
    title: "O microfone está bloqueado",
    help: "Toque em Tentar de novo e, se o celular perguntar, escolha Permitir. Se não perguntar, libere o microfone nas permissões do aplicativo.",
  },
  "no-microphone": {
    title: "Não encontrei o microfone",
    help: "Ele pode estar em uso por outro aplicativo ou ligação. Feche o outro aplicativo e tente de novo.",
  },
  "no-speech": {
    title: "Não ouvi nada",
    help: "Aproxime o celular da boca, toque em Tentar de novo e fale logo em seguida.",
  },
  offline: {
    title: "A fala precisa de internet",
    help: "O celular está sem conexão. Você pode digitar a despesa normalmente.",
  },
  unavailable: {
    title: "A fala não funcionou agora",
    help: "Tente de novo em alguns instantes ou digite a despesa.",
  },
};

const START_TIMEOUT = 12_000;
const MAX_LISTENING = 25_000;

export interface ListenHandlers {
  onListening(): void;
  /** Texto parcial, para a pessoa ver que está sendo ouvida. */
  onPartial(text: string): void;
  /** Alternativas de transcrição, da mais provável para a menos. */
  onDone(transcripts: string[]): void;
  onProblem(problem: VoiceProblem): void;
}

export interface ListenSession {
  /** Termina de ouvir e usa o que já foi falado. */
  finish(): void;
  /** Descarta tudo. */
  cancel(): void;
}

const toProblem = (error: string): VoiceProblem => {
  switch (error) {
    case "not-allowed":
      return "permission";
    case "audio-capture":
      return "no-microphone";
    case "no-speech":
      return "no-speech";
    case "network":
      return "offline";
    case "service-not-allowed":
    case "language-not-supported":
      return "unsupported";
    default:
      return "unavailable";
  }
};

export function listen(handlers: ListenHandlers): ListenSession {
  const noop: ListenSession = { finish: () => {}, cancel: () => {} };
  const Recognizer = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognizer) {
    handlers.onProblem("unsupported");
    return noop;
  }

  const recognizer = new Recognizer();
  recognizer.lang = "pt-BR";
  recognizer.continuous = false;
  recognizer.interimResults = true;
  recognizer.maxAlternatives = 3;

  let settled = false;
  let transcripts: string[] = [];
  let problem: VoiceProblem | null = null;
  let timer = 0;

  const settle = (report: () => void) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timer);
    report();
  };
  const finishWithText = () =>
    settle(() => {
      if (transcripts.length > 0) handlers.onDone(transcripts);
      else handlers.onProblem(problem ?? "no-speech");
    });

  recognizer.onstart = () => {
    if (settled) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => recognizer.stop(), MAX_LISTENING);
    handlers.onListening();
  };
  recognizer.onresult = (event) => {
    if (settled) return;
    // Alguns Androids mandam o mesmo trecho em vários resultados. Fica o que não se repete.
    const parts: string[] = [];
    for (let i = 0; i < event.results.length; i += 1) {
      const text = event.results[i][0]?.transcript.trim() ?? "";
      const previous = parts[parts.length - 1];
      if (previous !== undefined && text.toLowerCase().startsWith(previous.toLowerCase())) parts.pop();
      if (text) parts.push(text);
    }
    const best = parts.join(" ");
    const alternatives =
      event.results.length === 1
        ? Array.from({ length: event.results[0].length }, (_, i) => event.results[0][i].transcript.trim())
        : [best];
    transcripts = alternatives.filter(Boolean);
    if (best) handlers.onPartial(best);
  };
  recognizer.onerror = ({ error }) => {
    problem = error === "network" && navigator.onLine ? "unavailable" : toProblem(error);
  };
  recognizer.onend = finishWithText;

  // Em alguns aparelhos (iPhone com o app instalado) o serviço nunca responde.
  timer = window.setTimeout(() => {
    settle(() => handlers.onProblem("unavailable"));
    recognizer.abort();
  }, START_TIMEOUT);

  try {
    recognizer.start();
  } catch {
    settle(() => handlers.onProblem("unavailable"));
    return noop;
  }

  return {
    finish: () => recognizer.stop(),
    cancel: () => {
      settle(() => {});
      recognizer.abort();
    },
  };
}
