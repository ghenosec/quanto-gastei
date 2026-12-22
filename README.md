# Quanto Gastei

Aplicativo (PWA) para anotar despesas pessoais falando ou digitando e saber quanto foi gasto em qualquer período. Feito para quem tem pouca familiaridade com tecnologia. Os dados ficam só no aparelho: não há servidor, login nem banco remoto.

## Executar

Requer Node.js 22 ou mais novo.

```bash
npm install
npm run dev        # desenvolvimento, em http://localhost:3000
npm run build      # gera a pasta out/ e o service worker
npm start          # serve a pasta out/ em http://localhost:3000
```

O uso sem internet só funciona na versão de produção (`npm run build` e `npm start`).

## Conferir

```bash
npm run check      # tipos, ESLint, testes unitários e build
npm run test:e2e   # fluxos completos no Chrome (precisa do build e do Chrome instalado)
```

## Publicar

Qualquer hospedagem de arquivos com HTTPS serve. Publique a pasta `out/`. HTTPS é obrigatório para o microfone, a instalação e o uso sem internet. Se possível, envie `sw.js` com `Cache-Control: no-cache`. O arquivo `vercel.json` já faz isso na Vercel.

**Não troque de endereço depois de começar a usar.** O navegador guarda os dados por endereço. Para mudar, salve uma cópia em Ajustes no endereço antigo e restaure no novo.

## Instalar no Android

1. Abra o endereço no Chrome.
2. Toque em **Instalar no celular**, na tela inicial do aplicativo. Se o botão não aparecer, abra o menu do Chrome (três pontos) e escolha **Instalar aplicativo** ou **Adicionar à tela inicial**.
3. Abra pelo ícone novo e toque em **Falar despesa** uma vez, para permitir o microfone.

## Instalar no iPhone

1. Abra o endereço no Safari.
2. Toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.
3. Abra pelo ícone novo e toque em **Falar despesa**. Se o iPhone perguntar, toque em **Permitir**.

O iPhone pode recusar o microfone do aplicativo, principalmente quando ele está instalado. Nesse caso, a tela oferece o microfone do teclado, que preenche a mesma frase. Se ele não aparecer no teclado, ligue o **Ditado** em Ajustes, Geral, Teclado. O código no fim da tela mostra o motivo da recusa.

O Safari e o ícone instalado podem guardar dados separados. Instale antes de começar a anotar.

## Organização

| Pasta | Conteúdo |
|---|---|
| `src/domain` | Regras de negócio puras: dinheiro em centavos, períodos, totais, categorias, relatório |
| `src/storage` | IndexedDB, repositório e cópia de segurança |
| `src/voice` | `recognizer.ts` transforma fala em texto; `interpret.ts` transforma texto em despesa |
| `src/report` | Geração do PDF |
| `src/hooks` | Ligação entre dados, navegador e telas |
| `src/components` | Telas (`screens/`), componentes e primitivas (`ui/`) |
| `src/app` | Rotas, manifest e `globals.css` com os design tokens |
| `scripts` | Service worker, ícones e servidor local |

As decisões e os motivos estão em [docs/DECISOES.md](docs/DECISOES.md).
