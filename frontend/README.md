# Frontend

Aplicativo SvelteKit com saída estática para navegador e Tauri, gerenciado pelo workspace pnpm da raiz.

- `src/routes/`: biblioteca, editor e revisão.
- `src/lib/domain.ts`: geração de cartões, validação e agendamento FSRS compartilhado entre navegador e webview.
- `src/lib/repository.ts`: contrato de persistência e adaptadores IndexedDB/Tauri.
- `src/lib/CardContent.svelte` e `render.ts`: renderização de conteúdo, incluindo HTML/CSS isolado.
- `src/lib/CardEditor.svelte`: três propostas de editor com rascunho compartilhado e prévia ao vivo.
- `src/lib/GroupInput.svelte`: seleção compartilhada de tags e coleções por sugestões, teclado e chips removíveis.
- `src/lib/GroupManager.svelte`: gestão compartilhada de tags e coleções, com exportação e importação de listas independentes.
- `src/lib/collection-paths.ts` e `CollectionTree.svelte`: normalização dos caminhos, relação entre pastas e árvore da navegação.
- `src/navigation.css`: navegação inferior no mobile, inclusive em orientação horizontal, com espaço para a área segura do dispositivo.
- `src/service-worker.ts`: cache da interface de produção para uso offline.
- `tests/`: testes de navegador contra a build estática.
- `src/lib/i18n/locales/`: catálogos de português (`pt-BR`) e inglês (`en`) com chaves tipadas, interpolação e plurais com `Intl`.
- `src/lib/preferences.ts`: idioma e aparência, com persistência local e integração com a preferência de tema do sistema.
- `src/theme.css`: paletas semânticas para os temas claro e escuro. O escuro usa preto/azul-marinho, texto branco e detalhes em verde escuro.

Use `pnpm dev`, `pnpm check`, `pnpm test` e `pnpm test:e2e` a partir da raiz.

O adaptador é escolhido pelo ambiente: o navegador usa IndexedDB; Tauri chama o backend Rust. Nenhum fallback silencioso troca SQLite por IndexedDB se o backend nativo falhar.

Os dados do IndexedDB pertencem à origem atual do navegador. Limpar os dados do site remove essa biblioteca; o backup JSON permite transportá-la e recuperá-la. Não há sincronização automática entre navegador e aplicativo.

O cabeçalho oferece uma bandeira retangular para alternar o idioma e um botão de tema, ambos sem borda e com área de toque de 44 px. As preferências são mantidas após reabrir o aplicativo. Alterar o idioma traduz a interface, preservando o conteúdo dos cartões. Sem uma escolha manual de tema, o aplicativo acompanha o sistema.

Os testes de aparência cobrem biblioteca, editor, revisão e restauração em oito resoluções entre 320 e 1280 px, incluindo orientação horizontal, nas duas línguas e nos dois temas. Incluem conteúdo longo para verificar quebra de texto e ausência de rolagem horizontal, além da posição e área de toque dos controles do cabeçalho.

Há testes específicos para a alternância dos três editores sem perda do rascunho, persistência da escolha, sugestões e criação de tags com Enter, remoção de vínculos, mesclagem, exclusão e exportação/importação. A revisão oferece ajuste de texto e ocultação da navegação, com coluna de leitura limitada a 710 px no desktop.

Coleções têm registro independente e permitem vários vínculos por nota, com gestão equivalente à de tags. A migração aceita o campo legado `note.collection`; o formato atual usa `note.collections` e mantém o campo legado sincronizado com o primeiro vínculo. Uma lista explicitamente vazia representa uma nota sem coleção. Filtrar coleções seleciona cartões existentes, sem gerar cópias ou novos históricos.

A hierarquia usa caminhos completos separados por `/`. Selecionar uma pasta inclui as descendentes por padrão, com uma opção para usar somente vínculos diretos. Movimentos e renomeações atualizam a subárvore; destinos dentro da própria subárvore são rejeitados. Exportação e importação preservam os caminhos. A exclusão confirma a remoção da subárvore e de seus vínculos, mantendo os cartões.
