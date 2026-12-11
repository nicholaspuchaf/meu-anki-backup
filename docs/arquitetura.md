# Arquitetura e sequência de implementação

Este documento detalha a proposta aprovada em 25/10/2026. Não representa funcionalidades já implementadas.

## Primeira implementação

### Atualização: hierarquia e navegação mobile

Coleções são organizadas por caminhos separados por `/`, como `Programação/Rust/Ownership`. Os nomes atuais já identificam os vínculos; estender essa representação para caminhos preserva a compatibilidade com as listas e backups existentes. O registro cria ancestrais e normaliza a grafia de cada prefixo. Cada segmento aceita até 100 caracteres e o caminho completo até 1000; níveis vazios e `.`/`..` são rejeitados. A migração SQLite 004 amplia as colunas de nomes mantendo as relações existentes.

A seleção usa limites de segmento para distinguir uma pasta de nomes com prefixos semelhantes. A fila é formada por cartões vencidos de notas no escopo, com identificadores únicos. A inclusão de descendentes é padrão, e pode ser desativada no filtro da biblioteca. Renomear ou mover aplica a mudança à subárvore; movimentos para dentro da própria subárvore são inválidos. Excluir remove os registros e vínculos da subárvore após confirmação, preservando cartões e revisões.

A mesma navegação principal é apresentada como barra inferior fixa no mobile e como menu lateral no desktop. O conteúdo reserva espaço para a barra e a área segura do dispositivo. O destaque de revisão da biblioteca foi removido; o início de sessão fica no cabeçalho e na navegação.

### Atualização: editor, tags e leitura

Coleções também possuem gestão independente, com criação, busca, renomeação/mesclagem, exclusão, exportação/importação e seletor de sugestões com Enter e chips removíveis. A nota usa `collections[]`; o campo antigo `collection` é migrado e mantido como projeção do primeiro vínculo. O registro `Library.collections` preserva coleções vazias. A migração SQLite 003 cria o registro e a relação `note_collections`, sem alterar identidades de cartões ou revisões. A exclusão remove somente vínculos e permite notas sem coleção. A importação de listas mescla nomes; o backup completo preserva os vínculos.

O editor oferece três composições visuais sobre o mesmo rascunho: Estúdio, Foco e Caderno, com escolha local persistida e prévia isolada para HTML. O registro independente de tags fica no campo aditivo `Library.tags`; bibliotecas antigas derivam esse registro das notas. O SQLite usa a migração 002 e uma tabela de tags. Renomear para um nome existente mescla os vínculos; excluir uma tag remove seus vínculos, mantendo cartões, agendamento e histórico.

Listas de tags usam um JSON separado (`format: meu-anki-tags`, versão 1); a importação mescla nomes. O backup completo inclui o registro e as associações das notas. A interface de revisão tem largura de leitura limitada, progresso da sessão, ajuste de fonte e modo sem navegação.

### Fundação inicial

O código está separado entre `frontend/` e `backend/`, conforme solicitado pelo usuário. `backend/core/` contém os modelos Rust, validação e SQLite; `backend/src-tauri/` contém a integração Tauri. O frontend usa SvelteKit estático.

Para a primeira entrega, o agendador foi implementado com `ts-fsrs@5.4.2` em um módulo TypeScript compartilhado entre navegador e webview Tauri. Essa escolha evita duplicação de algoritmo entre duas linguagens e dispensa WebAssembly por enquanto. Rust valida os dados e persiste conteúdo e revisões atomicamente. A retenção inicial é 90%; versão e parâmetros ficam registrados em cada revisão.

O adaptador web usa IndexedDB e uma transação por alteração da biblioteca. O SQLite mantém tabelas distintas de notas, cartões e revisões, índices e chaves estrangeiras; a migração inicial fica em `backend/core/migrations/`. Os dois adaptadores rejeitam gravações com uma revisão da biblioteca desatualizada. O contrato inicial transfere um retrato completo da biblioteca; o SQLite evita reescrever registros idênticos, mas ainda carrega o conjunto completo. Paginação e comandos incrementais são trabalho futuro para grandes volumes.

Notas de lacunas usam `{{c1::resposta}}`. A identidade do cartão combina identificador da nota e número da lacuna; repetir um número esconde vários trechos no mesmo cartão. Edições preservam agendamento. Variantes removidas ficam suspensas e conservam o histórico; reintroduzir o mesmo número reativa o cartão. Reutilizar o número para outro conceito mantém o histórico anterior, portanto o número representa a identidade semântica da pergunta.

Nesta etapa, a organização oferece uma coleção por nota e tags. Ainda não há entidades independentes de biblioteca e template, relações com várias coleções ou gestão em lote. HTML/CSS livre fica nos campos da nota, é sanitizado e exibido em iframe com sandbox sem permissões e política que bloqueia scripts e rede.

O backup inicial é JSON versionado com conteúdo e histórico, validado antes da substituição confirmada pelo usuário. O ZIP com mídias continua previsto para a etapa de portabilidade. O navegador tem cache da interface de produção para uso offline após o primeiro carregamento completo. O agendamento compara instantes UTC; o contador de revisões de hoje usa o dia local do dispositivo, à meia-noite. Virada de dia configurável ainda não existe.

O núcleo SQLite e a interface web têm testes automatizados. GTK/WebKit de desenvolvimento não estão disponíveis no ambiente atual; desktop nativo, Android e iOS ainda precisam de compilação e testes nos ambientes correspondentes.

## Componentes

| Componente | Responsabilidade |
| --- | --- |
| Interface Svelte com TypeScript | Editor, biblioteca, busca, revisão e navegação responsiva |
| pnpm | Dependências e comandos do frontend |
| Núcleo Rust | Regras de revisão e operações de dados dos aplicativos |
| Tauri | Aplicativos desktop/mobile e integração controlada com o dispositivo |
| Persistência | SQLite nos aplicativos e adaptador de navegador a definir |
| Renderizador de cartões | Apresentação dos campos com templates HTML/CSS isolados |
| Transferência | Exportação, importação, backup e restauração |

O navegador não executa comandos Tauri. A interface dependerá de contratos de aplicação, com implementações adequadas a cada plataforma. Rust compilado para WebAssembly é uma alternativa a validar para compartilhar o agendador; não é uma decisão fechada.

SvelteKit com saída estática é a proposta inicial para compartilhar a interface. O projeto terá uma prova de viabilidade do armazenamento web antes de assumir que o comportamento do SQLite nativo pode ser reproduzido no navegador.

## Conteúdo e identidade

Notas guardam campos estruturados. Tipos de nota definem esses campos e as regras de geração. Templates definem apresentação. Cartões gerados têm identificadores estáveis e agendamento individual.

Exemplo: uma nota com três lacunas pode produzir três cartões com históricos distintos. Corrigir a redação da nota não deve recriar todos os cartões. Remover ou alterar a identidade de uma lacuna exige uma regra explícita de preservação ou arquivamento do histórico, a definir antes de implementar o gerador.

HTML independente por cartão não será a única fonte de conteúdo. Campos, templates e metadados ficam no armazenamento da aplicação; arquivos editáveis fazem parte da exportação. Edição externa com acompanhamento de arquivos não integra o recorte inicial.

## Agendamento

FSRS será o algoritmo de repetição espaçada. A biblioteca e sua versão ainda serão selecionadas e verificadas antes da implementação.

Cada revisão registra cartão, instante, avaliação e informações necessárias para reproduzir a atualização de estado. A persistência da revisão e do novo agendamento ocorre em uma transação. A versão do algoritmo e dos parâmetros usados precisa ser identificável.

Seleção da sessão é separada do agendador. Sessões livres podem ser configuradas para não alterar o agendamento. Um cartão presente em várias coleções mantém um único estado e aparece uma vez na mesma fila.

Complexidade declarada, duração estimada e dificuldade observada são dimensões diferentes. Avaliações disponíveis: não lembrei, difícil, bom e fácil. Datas de revisão precisam de uma política explícita de fuso e virada do dia.

## Segurança e apresentação

HTML de notas, templates e pacotes importados é conteúdo não confiável. A implementação combinará sanitização, política de conteúdo e renderização em contexto isolado, sem acesso às APIs Tauri. CSS do cartão não deve alcançar a interface do aplicativo.

JavaScript arbitrário fica fora do primeiro recorte. Links externos e carregamento remoto de mídia terão comportamento explícito. Mídias locais serão referenciadas por identificadores portáveis, sem depender de caminhos absolutos do computador de origem.

O editor terá formulários por tipo, pré-visualização e modo de edição de HTML/CSS. A visualização deverá contemplar tela pequena, tema claro/escuro, teclado e conteúdo longo.

## Armazenamento e transferência

Entidades previstas: bibliotecas, coleções, tags, tipos de nota, notas, templates, cartões, revisões, estado de agendamento e mídias. Relações de tags e coleções evitam cópias do cartão.

O banco terá identificadores estáveis, migrações versionadas, integridade referencial e índices para busca e cartões vencidos. A organização física e o esquema SQL serão definidos na implementação.

O formato próprio de transferência será um ZIP com manifesto versionado, conteúdo estruturado, templates e mídias. Exportação de conteúdo e backup com histórico terão finalidades distintas. A importação precisará validar versão, referências, tamanho e caminhos do pacote, além de definir duplicação e conflitos por identificador.

Sincronização automática continua pendente. Caso necessária, deverá conciliar conteúdo, exclusões e revisões entre dispositivos; copiar arquivos SQLite não é o protocolo de sincronização.

## Entregas e critérios de conclusão

### 1. Fundação multiplataforma

Preparar Svelte/TypeScript/pnpm e Tauri/Rust, contratos de persistência e estrutura do núcleo. Validar interface no navegador e em alvo nativo disponível; realizar uma prova de gravação, reabertura e recuperação de dados no navegador. Registrar limitações de ambiente para mobile/iOS.

### 2. Primeiro fluxo completo

Criar uma nota de pergunta/resposta, gerar seu cartão, salvar, reiniciar, revisar e registrar avaliação/agendamento FSRS. O critério de conclusão é executar esse ciclo sem perda de dados e com histórico consistente.

### 3. Tipos e apresentação

Adicionar lacunas, identificação de erro e HTML/CSS livre com pré-visualização. Verificar preservação da identidade de cartões e isolamento de conteúdo malicioso, além de responsividade e acessibilidade.

### 4. Gestão da biblioteca

Adicionar busca, tags, coleções e operações em lote. Validar recuperação de conteúdo com milhares de cartões e ausência de duplicação de histórico ao agrupar cartões.

### 5. Portabilidade e recuperação

Implementar exportação/importação e backup/restauração. Verificar ida e volta preservando conteúdo, mídias e, no backup, histórico; importações inválidas não devem deixar alterações parciais.

### 6. Estratégias e tipos especializados

Adicionar sessões por assunto, duração e dificuldade, coleções inteligentes e formulários de serviços, programação e perguntas de especialista. A prioridade de sincronização e da publicação por plataforma depende das decisões ainda abertas.

## Referências técnicas

- [Tauri e plataformas atendidas](https://tauri.app/start/)
- [Integração do Tauri com SvelteKit](https://tauri.app/start/frontend/sveltekit/)
- [Pré-requisitos por plataforma](https://tauri.app/start/prerequisites/)
- [Templates do Anki](https://docs.ankiweb.net/templates/intro.html)
- [Agendamento do Anki e FSRS](https://faqs.ankiweb.net/what-spaced-repetition-algorithm.html)
