"use client";

import { Check, Keyboard, LoaderCircle, Mic, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MovementInput } from "@/domain/types";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-browser";
import { showToast } from "@/hooks/use-toast";
import { savedMessage, saveNew } from "@/lib/save";
import { interpretBest } from "@/voice/interpret";
import { voiceMessage } from "@/voice/messages";
import { finishVoice, resetVoice, startVoice, useVoice, type VoiceState } from "@/voice/session";
import { MovementForm, type MovementDraft } from "../movement-form";
import { DataErrorNotice, Page } from "../page";
import { Button, ButtonLink } from "../ui/button";
import { inputStyles } from "../ui/field";
import { Notice } from "../ui/notice";
import { VoiceReview } from "../voice-review";

export function VoiceScreen() {
  const router = useRouter();
  const today = useToday();
  const data = useAppData();
  const voice = useVoice();
  const [typed, setTyped] = useState<string | null>(null);
  const [draft, setDraft] = useState<MovementDraft | null>(null);
  const mounted = useRef(false);

  // Desliga o microfone ao sair. A espera evita desligar na remontagem do modo de desenvolvimento.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.setTimeout(() => {
        if (!mounted.current) resetVoice();
      }, 0);
    };
  }, []);

  const speak = () => {
    setTyped(null);
    startVoice();
  };
  const save = async (input: MovementInput) => {
    const movement = await saveNew(input);
    showToast(savedMessage(movement));
    router.replace("/");
  };

  if (data.status === "error") return <DataErrorNotice />;
  const ready = data.status === "ready" && today !== "";

  if (draft && ready) {
    return (
      <Page title="Corrigir informações" back>
        <MovementForm draft={draft} categories={data.categories} movements={data.movements} today={today} allowTypeChange onSave={save} />
      </Page>
    );
  }

  const transcripts = typed ? [typed] : voice.name === "heard" ? voice.transcripts : null;
  if (transcripts && ready) {
    const reading = interpretBest(transcripts, { today, categories: data.categories, history: data.movements });
    return (
      <Page title={reading.type === "expense" ? "Despesa identificada" : "Saque identificado"} back>
        <VoiceReview
          key={reading.transcript}
          reading={reading}
          categories={data.categories}
          movements={data.movements}
          today={today}
          onSave={save}
          onEdit={setDraft}
        />
        <Button variant="quiet" full onClick={speak}>
          <RotateCcw aria-hidden />
          Falar de novo
        </Button>
      </Page>
    );
  }

  if (voice.name === "problem") {
    const { title, help } = voiceMessage(voice.problem, voice.apple);
    const canRetry = voice.problem !== "unsupported" && voice.problem !== "insecure";
    return (
      <Page title="Falar despesa" back>
        <Notice tone="warning" title={title}>
          <p>{help}</p>
        </Notice>
        <KeyboardDictation apple={voice.apple} onSubmit={setTyped} />
        <div className="space-y-3 border-t border-line pt-6">
          {canRetry && (
            <Button size="large" full onClick={speak}>
              <Mic aria-hidden />
              Tentar de novo
            </Button>
          )}
          <ButtonLink href="/adicionar/" replace size="large" full>
            <Keyboard aria-hidden />
            Digitar despesa
          </ButtonLink>
          <p className="text-center text-small text-ink-soft">Código: {voice.detail}</p>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Falar despesa" back>
      <Listening voice={voice} onStart={speak} />
    </Page>
  );
}

const STATUS: Record<Exclude<VoiceState["name"], "problem">, string> = {
  ready: "Pronto para ouvir",
  starting: "Preparando o microfone…",
  listening: "Pode falar, estou ouvindo.",
  processing: "Entendendo o que você falou…",
  heard: "Entendendo o que você falou…",
};

function Listening({ voice, onStart }: { voice: Exclude<VoiceState, { name: "problem" }>; onStart: () => void }) {
  const listening = voice.name === "listening";
  const working = voice.name === "processing" || voice.name === "heard";
  return (
    <div className="flex flex-col items-center gap-8 pt-4 text-center">
      <div className="relative grid size-40 place-items-center">
        {listening && <span aria-hidden className="absolute inset-0 animate-listening rounded-full bg-brand" />}
        <span className="relative grid size-40 place-items-center rounded-full bg-brand text-on-brand">
          {working ? <LoaderCircle aria-hidden className="size-16 animate-spin" /> : <Mic aria-hidden className="size-16" />}
        </span>
      </div>
      <p role="status" className="text-title font-bold">
        {STATUS[voice.name]}
      </p>
      {voice.name === "starting" && <p>Se o celular perguntar, toque em Permitir.</p>}
      {listening && voice.partial && <p className="text-lead">“{voice.partial}”</p>}
      {(voice.name === "ready" || (listening && !voice.partial)) && (
        <p className="text-lead text-ink-soft">
          Diga o valor, com o que foi e como pagou.
          <br />
          Por exemplo: “Gastei 50 reais no mercado no PIX”.
        </p>
      )}
      {voice.name === "ready" && (
        <Button variant="primary" size="large" full onClick={onStart}>
          <Mic aria-hidden />
          Tocar para falar
        </Button>
      )}
      {listening && (
        <Button variant="primary" size="large" full onClick={finishVoice}>
          <Check aria-hidden />
          Terminei de falar
        </Button>
      )}
      <ButtonLink href="/adicionar/" replace full>
        <Keyboard aria-hidden />
        Digitar despesa
      </ButtonLink>
    </div>
  );
}

/** O ditado do teclado funciona em qualquer iPhone e Android, com o aplicativo instalado ou não. */
function KeyboardDictation({ apple, onSubmit }: { apple: boolean; onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSubmit(text.trim());
      }}
    >
      <h2 className="text-lead">Fale pelo teclado</h2>
      <ol className="list-decimal space-y-1 pl-6">
        <li>Toque no campo abaixo.</li>
        <li>
          Toque no microfone <Mic aria-label="ícone de microfone" className="inline size-5" /> do teclado{apple ? ", no canto de baixo" : ""}.
        </li>
        <li>Fale e toque em Usar esta frase.</li>
      </ol>
      <label htmlFor="frase" className="sr-only">
        Frase da despesa
      </label>
      <textarea
        id="frase"
        rows={3}
        maxLength={300}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Gastei 50 reais no mercado no PIX"
        className={inputStyles}
      />
      <Button type="submit" variant="primary" size="large" full disabled={!text.trim()}>
        <Check aria-hidden />
        Usar esta frase
      </Button>
      {apple && (
        <p className="text-small text-ink-soft">O teclado não mostra o microfone? Abra os Ajustes do iPhone, entre em Geral, Teclado, e ligue o Ditado.</p>
      )}
    </form>
  );
}
