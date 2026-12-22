"use client";

import { Check, Keyboard, LoaderCircle, Mic, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { showToast } from "@/hooks/use-toast";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-browser";
import type { MovementInput } from "@/domain/types";
import { savedMessage, saveNew } from "@/lib/save";
import { interpretBest } from "@/voice/interpret";
import { listen, VOICE_MESSAGES, type ListenSession, type VoiceProblem } from "@/voice/recognizer";
import { MovementForm, type MovementDraft } from "../movement-form";
import { DataErrorNotice, Page } from "../page";
import { Button, ButtonLink } from "../ui/button";
import { inputStyles } from "../ui/field";
import { Notice } from "../ui/notice";
import { VoiceReview } from "../voice-review";

type Phase =
  | { name: "starting" }
  | { name: "listening"; partial: string }
  | { name: "processing" }
  | { name: "review"; transcripts: string[] }
  | { name: "edit"; draft: MovementDraft }
  | { name: "problem"; problem: VoiceProblem };

export function VoiceScreen() {
  const router = useRouter();
  const today = useToday();
  const data = useAppData();
  const [phase, setPhase] = useState<Phase>({ name: "starting" });
  const session = useRef<ListenSession | null>(null);

  const start = useCallback(() => {
    session.current?.cancel();
    session.current = listen({
      onListening: () => setPhase({ name: "listening", partial: "" }),
      onPartial: (partial) => setPhase((now) => (now.name === "listening" ? { name: "listening", partial } : now)),
      onDone: (transcripts) => setPhase({ name: "review", transcripts }),
      onProblem: (problem) => setPhase({ name: "problem", problem }),
    });
  }, []);

  // Quem tocou em "Falar despesa" já quer falar: começa a ouvir sem outro toque.
  useEffect(() => {
    const timer = window.setTimeout(start, 0);
    return () => {
      window.clearTimeout(timer);
      session.current?.cancel();
    };
  }, [start]);

  const restart = () => {
    setPhase({ name: "starting" });
    start();
  };
  const save = async (input: MovementInput) => {
    const movement = await saveNew(input);
    showToast(savedMessage(movement));
    router.replace("/");
  };

  if (data.status === "error") return <DataErrorNotice />;

  if (phase.name === "problem") {
    const { title, help } = VOICE_MESSAGES[phase.problem];
    return (
      <Page title="Falar despesa" back>
        <Notice tone="warning" title={title}>
          <p>{help}</p>
        </Notice>
        <div className="space-y-3">
          {phase.problem !== "unsupported" && (
            <Button variant="primary" size="large" full onClick={restart}>
              <Mic aria-hidden />
              Tentar de novo
            </Button>
          )}
          <ButtonLink href="/adicionar/" replace size="large" full>
            <Keyboard aria-hidden />
            Digitar despesa
          </ButtonLink>
        </div>
        <TypedPhrase onSubmit={(text) => setPhase({ name: "review", transcripts: [text] })} />
      </Page>
    );
  }

  if (data.status === "ready" && today) {
    if (phase.name === "review") {
      const reading = interpretBest(phase.transcripts, { today, categories: data.categories, history: data.movements });
      return (
        <Page title={reading.type === "expense" ? "Despesa identificada" : "Saque identificado"} back>
          <VoiceReview
            key={reading.transcript}
            reading={reading}
            categories={data.categories}
            movements={data.movements}
            today={today}
            onSave={save}
            onEdit={(draft) => setPhase({ name: "edit", draft })}
          />
          <Button variant="quiet" full onClick={restart}>
            <RotateCcw aria-hidden />
            Falar de novo
          </Button>
        </Page>
      );
    }
    if (phase.name === "edit") {
      return (
        <Page title="Corrigir informações" back>
          <MovementForm draft={phase.draft} categories={data.categories} movements={data.movements} today={today} allowTypeChange onSave={save} />
        </Page>
      );
    }
  }

  return (
    <Page title="Falar despesa" back>
      <Listening phase={phase} onFinish={() => {
        setPhase({ name: "processing" });
        session.current?.finish();
      }} />
    </Page>
  );
}

function Listening({ phase, onFinish }: { phase: Phase; onFinish: () => void }) {
  const listening = phase.name === "listening";
  const status = listening ? "Pode falar, estou ouvindo." : phase.name === "starting" ? "Preparando o microfone…" : "Entendendo o que você falou…";
  return (
    <div className="flex flex-col items-center gap-8 pt-4 text-center">
      <div className="relative grid size-40 place-items-center">
        {listening && <span aria-hidden className="absolute inset-0 animate-listening rounded-full bg-brand" />}
        <span className="relative grid size-40 place-items-center rounded-full bg-brand text-on-brand">
          {phase.name === "starting" || listening ? (
            <Mic aria-hidden className="size-16" />
          ) : (
            <LoaderCircle aria-hidden className="size-16 animate-spin" />
          )}
        </span>
      </div>
      <p role="status" className="text-title font-bold">
        {status}
      </p>
      {phase.name === "starting" && <p>Se o celular perguntar, toque em Permitir.</p>}
      {listening &&
        (phase.partial ? (
          <p className="text-lead">“{phase.partial}”</p>
        ) : (
          <p className="text-lead text-ink-soft">
            Diga o valor, com o que foi e como pagou.
            <br />
            Por exemplo: “Gastei 50 reais no mercado no PIX”.
          </p>
        ))}
      {listening && (
        <Button variant="primary" size="large" full onClick={onFinish}>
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

/** Mesma leitura da fala, para quem usa o microfone do teclado ou prefere escrever. */
function TypedPhrase({ onSubmit }: { onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      className="space-y-3 border-t border-line pt-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSubmit(text.trim());
      }}
    >
      <label htmlFor="frase" className="block text-lead font-bold">
        Ou escreva a frase
      </label>
      <textarea
        id="frase"
        rows={2}
        maxLength={300}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Gastei 50 reais no mercado no PIX"
        aria-describedby="frase-dica"
        className={inputStyles}
      />
      <p id="frase-dica" className="text-small text-ink-soft">
        Se o teclado tiver um microfone, você pode tocar nele e falar.
      </p>
      <Button type="submit" full disabled={!text.trim()}>
        Usar esta frase
      </Button>
    </form>
  );
}
