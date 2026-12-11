# Meu Anki: proposta inicial

Proposta aprovada pelo usuário em 25/10/2026. Os detalhes ainda pendentes estão indicados explicitamente.

## Problema

Como permitir que uma pessoa crie cartões personalizados sobre o que estuda, encontre conteúdo entre milhares de cartões e revise no momento adequado em seus dispositivos?

## Direção aprovada

Aplicativo pessoal com Svelte, TypeScript e pnpm, Rust e Tauri, destinado a desktop, mobile e navegador. Interface compartilhada e armazenamento separado da apresentação para acomodar os diferentes ambientes.

Separar notas estruturadas, templates HTML/CSS, cartões gerados e histórico de revisões. Usar SQLite nos aplicativos, adotar FSRS para agendamento e oferecer estratégias independentes para selecionar sessões de estudo. HTML livre terá renderização isolada e sem acesso às APIs nativas.

## Hipóteses a validar

- [ ] Formulários por tipo tornam a criação rápida: criar e editar cartões reais dos assuntos estudados.
- [ ] Os critérios de acerto permitem avaliar respostas abertas consistentemente: revisar explicações curtas e longas.
- [ ] Busca, tags e coleções permitem encontrar conteúdo em grande volume: experimentar uma biblioteca de milhares de cartões.
- [ ] A interface compartilhada atende toque e teclado: validar no navegador e em um dispositivo móvel desde as primeiras entregas.
- [ ] A camada de persistência atende o navegador offline: testar gravação, reinício, restauração e limites de armazenamento no ambiente escolhido.

## Escopo inicial proposto

- Criar, editar, visualizar e revisar cartões.
- Pergunta/resposta, lacunas, identificação de erro e modo HTML/CSS livre.
- Avaliações não lembrei, difícil, bom e fácil, com agendamento FSRS.
- Bibliotecas, coleções, tags, busca e operações em lote.
- Exportação/importação de conteúdo e backup/restauração com histórico.
- Interface responsiva e funcionamento offline após instalação ou carregamento inicial apropriado.

## Etapas seguintes

Formulários especializados para serviços, problemas de programação, código com erro e perguntas de especialista. Coleções inteligentes e sessões por duração, assunto ou dificuldade observada.

## Fora do primeiro recorte proposto

- Execução de código de programação: exige ambiente próprio de execução e isolamento.
- JavaScript arbitrário nos cartões: amplia o risco e a complexidade do isolamento.
- Compatibilidade com arquivos Anki `.apkg`: é diferente do formato próprio de exportação e precisa de avaliação específica.
- Marketplace, colaboração e geração por IA: não foram solicitados para a primeira entrega.

Sincronização automática não está excluída nem aprovada para uma fase específica; sua prioridade depende de resposta do usuário.

## Perguntas em aberto

1. Sincronização automática entre dispositivos é requisito da primeira versão?
2. Qual plataforma deve ser a primeira usada para validar o produto?
3. Qual resultado deve orientar a primeira entrega: criação e revisão, organização ou personalização?
