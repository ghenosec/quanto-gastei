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
  | "insecure"
  | "permission"
  | "no-microphone"
  | "no-speech"
  | "offline"
  | "unavailable";

const START_TIMEOUT = 12_000;
const MAX_LISTENING = 25_000;
/** Sem nenhuma palavra neste tempo, o microfone não está ouvindo de verdade. */
const FIRST_WORD_TIMEOUT = 9_000;
/** Pausa depois da última palavra que encerra a fala, para navegadores que não avisam o fim. */
const SILENCE_TIMEOUT = 3_000;
const STOP_TIMEOUT = 2_500;

export interface ListenHandlers {
  onListening(): void;
  /** Texto parcial, para a pessoa ver que está sendo ouvida. */
  onPartial(text: string): void;
  /** Alternativas de transcrição, da mais provável para a menos. */
  onDone(transcripts: string[]): void;
  /** `code` é o motivo original do navegador, para investigar falhas. */
  onProblem(problem: VoiceProblem, code: string): void;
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

/**
 * Precisa ser chamada dentro do próprio toque: o Safari só libera o microfone nesse
 * instante. Também não confia no aviso de fim do navegador, porque versões do iOS
 * começam a ouvir e nunca mais respondem (WebKit 321436).
 */
export function listen(handlers: ListenHandlers): ListenSession {
  const noop: ListenSession = { finish: () => {}, cancel: () => {} };
  if (!window.isSecureContext) {
    handlers.onProblem("insecure", "insecure-context");
    return noop;
  }
  const Recognizer = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognizer) {
    handlers.onProblem("unsupported", "no-api");
    return noop;
  }

  const recognizer = new Recognizer();
  recognizer.lang = "pt-BR";
  recognizer.continuous = false;
  recognizer.interimResults = true;
  recognizer.maxAlternatives = 3;

  let settled = false;
  let transcripts: string[] = [];
  let failure: { problem: VoiceProblem; code: string } | null = null;
  let deadline = 0;
  let quiet = 0;

  const settle = (report: () => void) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(deadline);
    window.clearTimeout(quiet);
    report();
  };
  const conclude = (code: string) =>
    settle(() => {
      if (transcripts.length > 0) handlers.onDone(transcripts);
      else handlers.onProblem(failure?.problem ?? "no-speech", failure?.code ?? code);
    });
  const stop = () => {
    window.clearTimeout(deadline);
    window.clearTimeout(quiet);
    deadline = window.setTimeout(() => conclude("no-end"), STOP_TIMEOUT);
    recognizer.stop();
  };

  recognizer.onstart = () => {
    if (settled) return;
    window.clearTimeout(deadline);
    deadline = window.setTimeout(stop, MAX_LISTENING);
    quiet = window.setTimeout(() => {
      settle(() => handlers.onProblem("no-speech", "deaf"));
      recognizer.stop();
    }, FIRST_WORD_TIMEOUT);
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
    if (!best) return;
    handlers.onPartial(best);
    window.clearTimeout(quiet);
    quiet = window.setTimeout(stop, SILENCE_TIMEOUT);
  };
  recognizer.onerror = ({ error }) => {
    failure = { problem: error === "network" && navigator.onLine ? "unavailable" : toProblem(error), code: error };
  };
  recognizer.onend = () => conclude("end");

  deadline = window.setTimeout(() => {
    settle(() => handlers.onProblem("unavailable", "no-start"));
    recognizer.abort();
  }, START_TIMEOUT);

  try {
    recognizer.start();
  } catch (error) {
    settle(() => handlers.onProblem("unavailable", error instanceof Error ? error.name : "start-failed"));
    return noop;
  }

  return {
    finish: stop,
    cancel: () => {
      if (settled) return;
      settle(() => {});
      recognizer.abort();
    },
  };
}
