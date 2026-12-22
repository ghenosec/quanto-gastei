"use client";

import { Download, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useAppData } from "@/hooks/use-app-data";
import { promptInstall, usePwa } from "@/hooks/use-pwa";
import { setTheme, useTheme } from "@/hooks/use-theme";
import { APP_NAME, APP_VERSION } from "@/lib/app";
import { BackupSection } from "../backup-section";
import { CategoryManager } from "../category-manager";
import { DataErrorNotice, LoadingNotice, Page } from "../page";
import { Button } from "../ui/button";
import { Choice } from "../ui/choice";

export function SettingsScreen() {
  const data = useAppData();
  const theme = useTheme();
  const { installPrompt } = usePwa();
  if (data.status === "loading") return <LoadingNotice />;
  if (data.status === "error") return <DataErrorNotice />;

  return (
    <Page title="Ajustes">
      <div className="space-y-10">
        <Choice
          legend="Cores da tela"
          options={[
            { value: "light", label: "Clara", icon: <Sun aria-hidden /> },
            { value: "dark", label: "Escura", icon: <Moon aria-hidden /> },
          ]}
          value={theme}
          onChange={setTheme}
        />
        <Section id="copia" title="Cópia de segurança">
          <BackupSection data={data} />
        </Section>
        <Section title="Categorias">
          <CategoryManager categories={data.categories} />
        </Section>
        <Section title="Sobre o aplicativo">
          <p>
            <strong>{APP_NAME}</strong>, versão {APP_VERSION}.
          </p>
          <p>Seus gastos ficam guardados só neste aparelho. Ninguém mais tem acesso a eles.</p>
          <p>Quando você fala uma despesa, o navegador usa a internet para transformar a voz em texto. O aplicativo não guarda o áudio.</p>
          {installPrompt ? (
            <Button variant="primary" full onClick={promptInstall}>
              <Download aria-hidden />
              Instalar no celular
            </Button>
          ) : (
            <p className="text-ink-soft">
              Para ter o ícone na tela do celular, abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial.
            </p>
          )}
        </Section>
      </div>
    </Page>
  );
}

const Section = ({ id, title, children }: { id?: string; title: string; children: ReactNode }) => (
  <section id={id} className="space-y-4">
    <h2 className="text-lead">{title}</h2>
    {children}
  </section>
);
