# Backend

Workspace Rust independente do frontend:

- `core/`: modelos, validação, migração SQLite e persistência transacional.
- `core/resources/flashcard-templates.json`: catálogo compartilhado com o editor e a skill.
- `core/src/bin/meu-anki-tools.rs`: ferramentas de consulta/validação, via CLI ou MCP stdio, sem acesso ao banco.
- `src-tauri/`: aplicativo nativo que publica `load_library`, `save_library` e `export_json` à janela principal.
- `plugins/backup-export/`: seletor de documentos e gravação Android para exportação de JSON.
- `assets/app-icon.svg`: fonte dos ícones gerados para as plataformas.

```sh
cargo test --manifest-path backend/Cargo.toml -p meu-anki-core
cargo fmt --manifest-path backend/Cargo.toml --all --check
```

Execute os comandos acima a partir da raiz. O núcleo não depende de GTK, WebKit ou de um processo Tauri para ser testado.

A migração inicial cria tabelas `notes`, `cards`, `reviews` e `metadata`. Campos usados em relações e agendamento têm colunas próprias; o conteúdo completo de cada entidade fica em um payload JSON validado pelo modelo Rust. Uma transação inclui conteúdo, histórico e atualização do contador de revisão da biblioteca.

A migração `002_tags.sql` acrescenta a tabela `tags` e recupera os nomes já usados nas notas. O registro preserva tags ainda sem uso. A leitura normaliza espaços nas extremidades e mescla nomes que diferem apenas por maiúsculas/minúsculas; alterações no registro e nos vínculos são gravadas na mesma transação dos demais dados.

A migração `003_collections.sql` cria `collections` e `note_collections`, com chaves estrangeiras e vínculo único por nota/coleção. Migra o campo escalar antigo e preserva cartões e revisões. Os registros também guardam coleções sem uso. Backups antigos são aceitos; `note.collection` é mantido como o primeiro vínculo ou uma string vazia quando não há coleção.

A migração `004_collection_paths.sql` amplia os caminhos de coleções para até 1000 caracteres e preserva os vínculos existentes. A versão SQLite atual é 4. Caminhos usam `/`, com até 100 caracteres por segmento; níveis vazios, `.` e `..` são rejeitados. A normalização cria ancestrais e preserva uma grafia canônica para cada caminho. O formato de biblioteca e a lista exportada mantêm a versão 1, representando a hierarquia pelos caminhos completos.

O banco é aberto com chaves estrangeiras ativas e tempo de espera para bloqueios. Migrações usam `user_version`; versões futuras desconhecidas são rejeitadas. A gravação exige o número esperado da revisão para impedir perda de alterações feitas por outra janela.

Os cartões guardam `retired` e `needsImprovement` no payload JSON, ambos com padrão `false` para dados e backups antigos. São estados independentes de `suspended`, que preserva variantes removidas durante a edição. Não foi necessária nova migração SQL: aposentadoria e melhoria são gravadas na transação normal e acompanham os backups, sem modificar agendamentos ou revisões.

Para iniciar o aplicativo integrado, use `pnpm desktop` na raiz após instalar os pré-requisitos do Tauri. Não há serviço HTTP para iniciar separadamente nesta arquitetura. No navegador, a persistência é feita pelo adaptador IndexedDB do frontend.

Para regenerar os ícones:

```sh
pnpm --filter meu-anki tauri icon assets/app-icon.svg --output src-tauri/icons
```
