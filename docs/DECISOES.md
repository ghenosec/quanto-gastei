# Decisões

## Produto

- **Digitar 430 significa R$ 430,00.** A máscara que empurra os dígitos (430 vira R$ 4,30) confunde quem não usa aplicativo de banco. O valor formatado aparece embaixo enquanto a pessoa digita.
- **O terracota só significa adicionar ou salvar.** As outras ações usam verde ou contorno. Excluir usa vinho com ícone de lixeira, para não se confundir com o terracota.
- **"Ajustes" no lugar de "Configurações".** A palavra cabe em letra grande na barra inferior.
- **Período em uma lista nativa.** Todas as opções aparecem de uma vez, em letra grande. Uma fileira de botões esconderia opções fora da tela.
- **"Últimos 7 dias" inclui hoje.** "Últimos 3 meses" vai do dia seguinte ao mesmo dia de três meses atrás até hoje.
- **Datas futuras são recusadas.** O aplicativo registra o que já foi gasto.
- **Categoria não trava o cadastro.** Ela é sugerida pela descrição; sem sugestão, fica em Outros. Uma correção da pessoa vale para as próximas vezes.

## Técnica

- **Exportação estática do Next.js.** Não há nada para o servidor fazer, e arquivos estáticos podem ser todos guardados para uso sem internet.
- **IndexedDB com Dexie.** localStorage é limitado, síncrono e não tem transações nem versões. A interface só conhece `src/storage/repository.ts`.
- **Validação com Zod ao gravar, ler e importar.** Um registro ilegível fica fora das contas, gera um aviso e não é apagado.
- **Service worker próprio.** `scripts/build-sw.mjs` lista os arquivos do build e calcula a versão pelo conteúdo. A versão nova espera a pessoa tocar em Atualizar ou fechar o aplicativo.
- **`<dialog>` nativo.** Prende o foco e fecha com o Voltar do Android sem biblioteca. Os componentes seguem o modelo do shadcn/ui (código no projeto, variantes com `cva`), sem Radix.
- **Sem Recharts e sem React Hook Form.** Barras em CSS e um formulário curto não justificam as dependências.
- **Partes não usadas do jsPDF** (HTML e SVG) são trocadas por um módulo vazio em `next.config.ts`.

## Voz

- **Regras locais, sem IA.** O domínio é pequeno, a resposta é imediata, não há custo, chave nem envio de dados a serviços nossos.
- **O reconhecimento é do navegador.** No Chrome, o áudio normalmente vai para o serviço do Google e precisa de internet. O aplicativo não grava áudio.
- **O que não foi dito é perguntado.** Dois valores, "cartão" sem tipo, parcelas ("10x de 300") e duas formas de pagamento viram perguntas. "Trinta e cinquenta" vira R$ 30,50 com um aviso para conferir.
- **O microfone liga dentro do toque.** O Safari recusa o microfone fora do instante do toque, então `VoiceLink` chama `startVoice()` antes de trocar de tela. Quem abre `/falar/` direto vê o botão Tocar para falar.
- **O aplicativo não espera o navegador para sempre.** No iOS 27 há relatos de o reconhecimento começar e nunca responder ([WebKit 321436](https://bugs.webkit.org/show_bug.cgi?id=321436)). Limites de tempo encerram a espera e oferecem o ditado do teclado.
- **O ditado do teclado é o caminho garantido no iPhone.** Ele funciona com o aplicativo instalado, em que o WebKit não promete o reconhecimento de voz ([225298](https://bugs.webkit.org/show_bug.cgi?id=225298)).
- **Sempre há saída.** Sem suporte, sem permissão ou sem internet, a pessoa pode escrever a frase, ditar pelo teclado ou digitar a despesa.

## Mudar o modelo de dados

1. Acrescente `db.version(2).stores(...).upgrade(...)` em `src/storage/db.ts`, sem alterar a versão 1.
2. Se o arquivo de cópia mudar, aumente `BACKUP_VERSION` e converta as versões antigas em `parseBackup`.
