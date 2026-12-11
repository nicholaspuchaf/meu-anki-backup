# AWS — responsabilidade compartilhada

Material gerado com a skill `meu-anki-flashcards` a partir de [aws-cloud-practioner-1.md](../../../aws-cloud-practioner-1.md), em português, mantendo a nomenclatura oficial dos serviços e termos pertinentes em inglês. Consulta documental: 2026-10-26.

São **114 notas e 116 cartões de revisão**, em 11 arquivos importáveis. Os quatro tipos disponíveis foram utilizados: 99 notas basic, 4 cloze, 10 error e 1 html. Duas notas cloze possuem duas variantes de revisão; as demais produzem um cartão por nota. Cada verso contém a resposta esperada e sua justificativa curta.

## Organização e cobertura

Coleção principal: `aws-cloud-practioner/dominio 2`. Cada seção numerada do arquivo de origem é uma subcoleção com seu número e título. Os 127 tópicos principais foram mapeados aos cartões em [coverage.json](coverage.json): `sourceObjectives` numera os itens iniciados por `- ` na respectiva seção, a partir de 1; os subitens de Patch Management, Configuration Management e Awareness and Training são tratados junto ao tópico pai. Os nomes Amazon S3 e Amazon DynamoDB dentro da seção 9 não criam novas seções numeradas.

| Seção | Assunto | Notas | Cartões | Arquivo |
| --- | --- | ---: | ---: | --- |
| 1 | Fundamentos do modelo de responsabilidade compartilhada | 8 | 9 | [01.json](01.json) |
| 2 | Responsabilidades exclusivas da AWS | 7 | 7 | [02.json](02.json) |
| 3 | Responsabilidades exclusivas do cliente | 14 | 14 | [03.json](03.json) |
| 4 | Responsabilidades compartilhadas entre AWS e cliente | 8 | 9 | [04.json](04.json) |
| 5 | Responsabilidade compartilhada no Amazon EC2 | 10 | 10 | [05.json](05.json) |
| 6 | Responsabilidade compartilhada no Amazon RDS | 11 | 11 | [06.json](06.json) |
| 7 | Responsabilidade compartilhada no AWS Lambda | 13 | 13 | [07.json](07.json) |
| 8 | Comparação entre EC2, RDS e Lambda | 10 | 10 | [08.json](08.json) |
| 9 | Aplicação do modelo em outros serviços AWS | 10 | 10 | [09.json](09.json) |
| 10 | Segurança e conformidade no modelo compartilhado | 8 | 8 | [10.json](10.json) |
| 11 | Cenários práticos e questões situacionais | 15 | 15 | [11.json](11.json) |

A sequência dos arquivos começa por fundamentos, passa a serviços e comparações e termina com 15 cenários originais. Cada cartão tem contexto próprio; o FSRS do aplicativo determina a ordem das revisões. Os tópicos deste arquivo concentram-se em responsabilidade compartilhada e aspectos de segurança/conformidade; o material não equivale a uma cobertura integral de todo o Domínio 2 do exame.

A revisão editorial considerou especialmente: distinção entre host OS e guest OS, RDS convencional versus modalidades com responsabilidades diferentes, manutenção e política de backup, runtime gerenciado do Lambda versus dependências do cliente, modos Auto/Function update/Manual e container images. As perguntas especificam as condições relevantes em vez de atribuir todas as atualizações à AWS.

## Uso no aplicativo

A carga solicitada foi realizada no SQLite nativo em `~/.local/share/dev.meuanki.app/meu-anki.sqlite3`, com backup anterior em `backups/native-import-lx1hy4/before-import.sqlite3`. O banco foi migrado do esquema 2 para o 4 pelo backend atual. Todos os 116 cartões foram inicializados como novos pelo mesmo código FSRS usado na interface.

Reabra o aplicativo com o código atual (`pnpm desktop`) para carregar o banco e as subcoleções. Se um binário antigo estiver aberto, encerre-o antes de iniciar a versão atual; ele pode não reconhecer o esquema novo. No navegador a persistência é IndexedDB, separada do SQLite: para estudar pela web, selecione os arquivos 01.json a 11.json em **Biblioteca → Importar cartões**, um arquivo por vez. O manifesto coverage.json é documentação e não deve ser importado como cartões.

A importação é aditiva e reimportar conteúdo idêntico preserva identidade, agendamentos e histórico. A carga em vários arquivos usa uma única transação de gravação e checa a revisão da biblioteca, evitando sobrescrever alterações concorrentes.

## Fontes oficiais consultadas

O arquivo do usuário define o escopo; as fontes abaixo fundamentam a revisão das condições técnicas. Não foram reproduzidas questões reais de exame.

- [AWS Shared Responsibility Model](https://aws.amazon.com/compliance/shared-responsibility-model/) — divisão geral, infraestrutura e categorias de controle.
- [Guia CLF-C02 — Security and Compliance](https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02-domain2.html) — referência do programa de certificação.
- [Amazon RDS — visão geral e responsabilidades](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html) — operação gerenciada e comparação com EC2.
- [Amazon RDS — manutenção](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_UpgradeDBInstance.Maintenance.html) — atualizações e opções de manutenção.
- [Lambda — responsabilidade pelas atualizações de runtime](https://docs.aws.amazon.com/lambda/latest/dg/runtime-management-shared.html) — modos de atualização e container images.
- [Amazon S3 — práticas de segurança](https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html) — acesso e proteção de objetos.
- [Amazon DynamoDB — segurança e conformidade](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/security.html) — responsabilidades no serviço.
- [IAM — práticas de segurança](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html) — identidades, MFA e least privilege.
- [AWS Artifact](https://docs.aws.amazon.com/artifact/latest/ug/what-is-aws-artifact.html) — relatórios e evidências do provedor.

## Verificação realizada

Os 11 pacotes passaram pelo validador Rust da skill. O mapa de cobertura referencia todos os 127 tópicos principais do arquivo. A integração de importação foi testada em um SQLite temporário no esquema 2 com uma nota e uma revisão preexistentes: a migração foi bem-sucedida, o histórico foi preservado, uma segunda importação não criou duplicatas e uma gravação com revisão desatualizada foi rejeitada.

No banco real foram confirmados 114 notas, 116 cartões novos, 13 coleções (raiz, domínio e 11 seções), ausência de violações de chaves estrangeiras e `PRAGMA integrity_check = ok`.

