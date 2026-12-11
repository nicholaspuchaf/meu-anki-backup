# Meu Anki

Projeto de um aplicativo pessoal de flashcards para criar conteúdo variado, organizar uma biblioteca e revisar com repetição espaçada.

A stack aprovada é Svelte com TypeScript e pnpm, Rust e Tauri, com destino a navegador, desktop e dispositivos móveis.

## Estado atual

Primeira versão local implementada: criação e edição de notas, cartões de pergunta/resposta, lacunas, identificação de erro e HTML/CSS isolado; revisão FSRS com quatro avaliações; busca, coleções, tags e backup JSON com histórico.

No navegador, os dados ficam em IndexedDB. A versão de produção inclui um service worker para reabrir offline depois do primeiro carregamento completo, em HTTPS ou localhost. O aplicativo Tauri usa o backend Rust com SQLite.

## Estrutura

```text
frontend/              SvelteKit, TypeScript, editor, revisão e adaptador web
backend/
  core/                Rust, validação, SQLite e migrações
  src-tauri/           Aplicativo Tauri, comandos IPC e permissões
  assets/              Fonte vetorial do ícone
fixtures/              Exemplos de contrato compartilhados pelos testes
docs/                  Proposta e arquitetura
```

## Executar no navegador

Requer Node.js 22.12+ e pnpm 11.23.0.

```sh
pnpm install
pnpm dev
```

Abra `http://localhost:5173`. A biblioteca começa vazia; use **Criar cartão**.

Para experimentar a versão de produção e o modo offline:

```sh
pnpm build
pnpm preview
```

O armazenamento é específico de cada origem do navegador, incluindo a porta. Desenvolvimento e preview podem ter bibliotecas distintas. O backup JSON transporta conteúdo e histórico entre elas; restaurá-lo substitui a biblioteca atual após confirmação.

## Aplicativo desktop

Requer Rust e os [pré-requisitos do Tauri](https://tauri.app/start/prerequisites/). No Ubuntu/Debian, as dependências incluem `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev`, `build-essential` e `patchelf`.

```sh
pnpm desktop
```

O banco `meu-anki.sqlite3` fica no diretório de dados do aplicativo, resolvido pelo Tauri. O backend não expõe um servidor HTTP: a interface nativa o acessa por comandos IPC específicos.

O ambiente desta implementação não tem GTK/WebKit de desenvolvimento. O núcleo Rust/SQLite foi testado separadamente; o executável Tauri e os alvos Android/iOS ainda precisam de validação em ambientes com os SDKs correspondentes. Os projetos nativos móveis ainda não foram gerados.

## Verificação

A opção **Exportar backup** abre o seletor nativo no aplicativo para escolher nome e destino. No desktop, o arquivo é gravado e sincronizado antes da confirmação; no Android, o seletor de documentos do sistema fornece o destino e a gravação usa `ContentResolver`, fechando o stream antes de anunciar sucesso. Cancelar encerra a operação sem mensagem de sucesso. A mesma infraestrutura atende às exportações de tags e coleções.

Na web, navegadores compatíveis usam [showSaveFilePicker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker). Nos demais, a exportação inicia um download para o destino configurado no navegador e a interface informa apenas o início desse download. O aplicativo nativo usa o [diálogo do Tauri](https://v2.tauri.app/plugin/dialog/) no desktop; a implementação Android evita a transferência de descritores que pode gerar [arquivos vazios em provedores de documentos](https://github.com/tauri-apps/plugins-workspace/issues/3356). Não são solicitadas permissões amplas de acesso ao armazenamento Android.

```sh
pnpm check
pnpm test
pnpm test:rust
pnpm --filter meu-anki exec playwright install chromium
pnpm test:e2e
```

Os testes de navegador usam a build de produção e verificam criação, edição, reabertura, revisão, backup/restauração, tela móvel, isolamento de HTML e funcionamento offline.

## Próximas entregas

Templates reutilizáveis independentes das notas, bibliotecas independentes, operações em lote, coleções inteligentes, mídias e pacote ZIP de transferência. Uma nota pode pertencer a várias coleções sem duplicar cartões. A busca/filtragem ocorre em memória, e o histórico de revisão é individual por cartão.

## Avaliar os editores e a revisão

Em **Criar cartão**, escolha entre **Estúdio** (prévia ao lado), **Foco** (coluna única com prévia opcional) e **Caderno** (frente e verso em páginas lado a lado no desktop). A troca mantém o rascunho, e a opção escolhida fica salva no dispositivo.

O menu **Tags** permite criar tags sem cartões, consultar uso, renomear/mesclar, excluir e exportar/importar uma lista JSON. No editor, digite no campo Tags e pressione Enter para adicionar a sugestão selecionada ou criar uma tag nova. As setas percorrem as sugestões; o × remove o vínculo do rascunho. Remover o vínculo não exclui a tag da biblioteca.

O menu **Coleções** oferece as mesmas operações e o mesmo seletor com sugestões, Enter e ×. Coleções podem existir sem cartões. Excluir uma coleção remove seus vínculos, preservando os cartões e o histórico; uma nota pode ficar sem coleção. A importação da lista de coleções mescla apenas os nomes, enquanto o backup completo inclui os vínculos. Dados antigos com uma única coleção por nota são migrados automaticamente.

Coleções têm hierarquia de subpastas. Escolha uma **Coleção pai**, use o botão **Criar subcoleção** de uma pasta ou escreva um caminho como `Programação/Rust/Ownership`. Os níveis intermediários são criados automaticamente. Renomear ou mover uma pasta leva suas descendentes junto; excluir uma pasta remove a subárvore e seus vínculos, com confirmação, preservando os cartões e revisões.

Na biblioteca, selecionar uma pasta inclui as subcoleções por padrão. Desmarque **Incluir subcoleções** para revisar apenas os vínculos diretos. O botão de revisão de uma pasta na gestão de coleções reúne os cartões vencidos dessa pasta e suas descendentes, sem duplicá-los.

No mobile, as seções Biblioteca, Revisar, Tags e Coleções ficam em uma barra inferior fixa, com espaço reservado para que o conteúdo não fique atrás dela. O antigo card de destaque da biblioteca foi removido; a revisão começa por um botão simples no cabeçalho ou pela navegação.

O backup completo inclui o registro de tags, inclusive as ainda sem uso. Arquivos antigos sem esse campo continuam sendo aceitos. A exportação separada de tags contém os nomes, sem cartões ou histórico; sua importação mescla os nomes com o registro atual.

A revisão tem uma coluna de leitura mais estreita, progresso da sessão, controles A−/A+ e um botão para ocultar a navegação. Ao avançar para outro cartão, a leitura retorna ao início do conteúdo.

A revisão omite o cabeçalho superior de preferências e o bloco introdutório “Sua revisão”. A interface utiliza cantos retos. As ações extras **Aposentar cartão** e **Marcar para melhoria** ficam separadas da avaliação de dificuldade. Aposentar remove apenas o cartão atual das revisões, preservando seu agendamento e histórico; em uma nota com lacunas, as outras variantes continuam ativas. Marcar para melhoria não altera a agenda. Na biblioteca, os filtros **Cartões ativos**, **Flashcards aposentados** e **Marcados para melhoria** permitem localizar o conteúdo, editar, reativar ou remover a marca.

O FSRS usa `ts-fsrs@5.4.2` em um módulo compartilhado entre as interfaces web e Tauri, com retenção de 90% e parâmetros registrados no histórico. O backend Rust é responsável pela validação e gravação transacional no aplicativo. Otimização personalizada de parâmetros ainda não foi implementada.

- [Proposta, escopo e hipóteses](docs/ideas/meu-anki.md)
- [Arquitetura e etapas de implementação](docs/arquitetura.md)
- [Glossário do domínio](CONTEXT.md)

Sincronização automática e plataforma prioritária continuam em aberto.
## Criação de flashcards com IA

A skill [`meu-anki-flashcards`](skills/meu-anki-flashcards/SKILL.md) consulta os templates reais do editor e gera um arquivo importável. O prompt pedagógico fica em [`generation-prompt.md`](skills/meu-anki-flashcards/references/generation-prompt.md).

Para instalar a skill no diretório de skills do Codex e registrar o MCP **somente neste projeto**:

```sh
python3 scripts/install-flashcard-skill.py
```

Reabra a sessão do Codex para carregar a skill e as ferramentas `list_flashcard_templates` e `validate_flashcards`. O registro segue a [configuração oficial de MCP do Codex](https://learn.chatgpt.com/docs/extend/mcp). O instalador preserva configurações existentes e recusa conflitos. Requer Python 3.11+ e Rust; não requer GTK/WebView ou o app aberto. Exemplo de pedido:

```text
Use $meu-anki-flashcards para criar cartões sobre ownership em Rust,
com base nestas anotações, para alguém em nível intermediário: …
```

No aplicativo, use **Biblioteca → Importar cartões** para selecionar o JSON gerado. A importação é aditiva e atômica, cria agendamentos pelo FSRS do aplicativo e preserva o histórico. Conteúdo idêntico não cria novas notas; tags e coleções são mescladas. O limite é 100 notas por arquivo (lacunas podem gerar mais cartões de revisão). **Restaurar backup** continua sendo a operação separada que substitui a biblioteca.

As ferramentas também funcionam sem MCP, inclusive antes de reabrir a sessão:

```sh
python3 skills/meu-anki-flashcards/scripts/tools.py list-templates
python3 skills/meu-anki-flashcards/scripts/tools.py validate cartoes.json
```

O catálogo versionado em `backend/core/resources/flashcard-templates.json` é compartilhado pelo editor Svelte, sanitizador HTML e ferramentas Rust. Ele descreve os quatro tipos implementados; HTML livre é conteúdo personalizável, não um registro adicional de templates. Ao alterar o contrato, atualize a revisão e os testes de compatibilidade. As ferramentas são locais e somente leitura; não acessam o banco nem geram cartões com um modelo por conta própria. A IA da skill cria o material, e a ferramenta valida compatibilidade, não correção factual.
