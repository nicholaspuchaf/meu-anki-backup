1. Fundamentos do modelo de responsabilidade compartilhada
Prioridade: Essencial
- Definição do AWS Shared Responsibility Model.
- Objetivo do modelo de responsabilidade compartilhada.
- Diferença entre Security OF the Cloud e Security IN the Cloud.
- Significado de segurança da infraestrutura versus segurança dos recursos utilizados pelo cliente.
- Por que utilizar serviços da AWS não elimina as responsabilidades de segurança do cliente.
- Relação entre responsabilidade compartilhada, segurança e conformidade.
- Como o modelo reduz a carga operacional do cliente.
- Como a escolha do serviço AWS modifica a divisão de responsabilidades.
2. Responsabilidades exclusivas da AWS
Prioridade: Essencial
- Segurança física dos data centers.
- Controle de acesso físico às instalações.
- Proteção e manutenção do hardware físico.
- Manutenção dos servidores físicos.
- Segurança da infraestrutura de rede global.
- Proteção da infraestrutura das regiões AWS.
- Proteção da infraestrutura das Availability Zones.
- Segurança da camada de virtualização e dos hipervisores.
- Manutenção e atualização do sistema operacional dos hosts físicos.
- Gerenciamento da infraestrutura subjacente aos serviços AWS.
- Responsabilidade da AWS pela disponibilidade e operação da infraestrutura, distinguindo-a da disponibilidade das aplicações do cliente.
3. Responsabilidades exclusivas do cliente
Prioridade: Essencial
- Proteção e gerenciamento dos próprios dados.
- Classificação de dados conforme sua sensibilidade.
- Gerenciamento de identidades e permissões utilizando AWS IAM.
- Aplicação do princípio do menor privilégio.
- Proteção das credenciais de acesso.
- Configuração e proteção da conta root.
- Configuração de autenticação multifator (MFA).
- Configuração de Security Groups.
- Configuração de regras de acesso à rede.
- Configuração de permissões para recursos AWS.
- Segurança do código desenvolvido pelo cliente.
- Configuração segura das aplicações.
- Gerenciamento das opções de criptografia e das chaves sob controle do cliente.
- Definição de políticas de backup e recuperação.
- Responsabilidade pela configuração segura dos serviços contratados.
- Cumprimento dos requisitos legais e regulatórios aplicáveis aos dados e às aplicações.
4. Responsabilidades compartilhadas entre AWS e cliente
Prioridade: Alta
- Conceito de controles compartilhados.
- Diferença entre compartilhar um controle e compartilhar a execução da mesma tarefa.
- Patch Management:
  - Atualizações da infraestrutura gerenciada pela AWS.
  - Atualizações de sistemas operacionais convidados e aplicações gerenciados pelo cliente.
- Configuration Management:
  - Configuração da infraestrutura AWS.
  - Configuração dos recursos e aplicações do cliente.
- Awareness and Training:
  - Treinamento dos funcionários da AWS.
  - Treinamento dos funcionários do cliente.
- Diferença entre controles herdados, compartilhados e específicos do cliente.
- Exemplos práticos de cada categoria de controle.
5. Responsabilidade compartilhada no Amazon EC2
Prioridade: Essencial
- Funcionamento do modelo de responsabilidade compartilhada no Amazon EC2.
- Por que EC2 é considerado um serviço IaaS.
- Responsabilidade da AWS pelo hardware e pela infraestrutura física.
- Responsabilidade da AWS pelo hipervisor.
- Responsabilidade do cliente pelo sistema operacional convidado.
- Responsabilidade do cliente pelas atualizações e patches do sistema operacional.
- Responsabilidade do cliente pela instalação e atualização de softwares.
- Responsabilidade do cliente pela segurança das aplicações.
- Configuração de Security Groups.
- Gerenciamento de permissões IAM relacionadas ao EC2.
- Responsabilidade pela configuração de criptografia dos volumes EBS.
- Responsabilidade pela proteção dos dados armazenados na instância.
- Responsabilidade por estratégias de backup e recuperação.
- Cenários de identificação de responsabilidades em instâncias EC2 comprometidas.
6. Responsabilidade compartilhada no Amazon RDS
Prioridade: Essencial
- Funcionamento do modelo de responsabilidade compartilhada no Amazon RDS.
- Diferença entre gerenciar um banco de dados em EC2 e utilizar Amazon RDS.
- Responsabilidade da AWS pela infraestrutura subjacente.
- Responsabilidade da AWS pelo gerenciamento do sistema operacional subjacente ao RDS.
- Responsabilidades da AWS pelo gerenciamento e manutenção do mecanismo de banco de dados, conforme a modalidade utilizada.
- Responsabilidade do cliente pelos dados armazenados.
- Responsabilidade do cliente pelos usuários e permissões do banco de dados.
- Responsabilidade do cliente pela configuração de acesso à instância RDS.
- Responsabilidade do cliente pela configuração de Security Groups.
- Configuração de criptografia dos dados.
- Configuração de backup e retenção.
- Diferença entre a execução automatizada de backups pela AWS e a definição das políticas de backup pelo cliente.
- Diferença entre o gerenciamento de patches no EC2 e no RDS.
- Cenários de acesso não autorizado a bancos de dados RDS.
7. Responsabilidade compartilhada no AWS Lambda
Prioridade: Essencial
- Funcionamento do modelo de responsabilidade compartilhada no AWS Lambda.
- Conceito de computação serverless.
- Responsabilidade da AWS pelo provisionamento e gerenciamento da infraestrutura.
- Responsabilidade da AWS pelo sistema operacional subjacente.
- Responsabilidade da AWS pelos ambientes de execução gerenciados, conforme o modelo de runtime.
- Responsabilidade do cliente pelo código das funções.
- Responsabilidade do cliente pelas dependências e bibliotecas incluídas no código.
- Responsabilidade do cliente pela configuração das funções.
- Responsabilidade do cliente pelas permissões IAM.
- Responsabilidade do cliente pela proteção de dados e informações sensíveis.
- Gerenciamento de variáveis de ambiente e segredos.
- Diferença entre atualizar o sistema operacional e atualizar dependências de uma função.
- Como a adoção de serverless altera as responsabilidades operacionais do cliente.
8. Comparação entre EC2, RDS e Lambda
Prioridade: Essencial
- Comparação das responsabilidades da AWS nos três serviços.
- Comparação das responsabilidades do cliente nos três serviços.
- Responsabilidade pelo sistema operacional em EC2, RDS e Lambda.
- Responsabilidade pelo código da aplicação em EC2, RDS e Lambda.
- Responsabilidade pelo gerenciamento de patches em cada serviço.
- Responsabilidade pelo controle de acesso em cada serviço.
- Responsabilidade pela proteção de dados em cada serviço.
- Relação entre nível de abstração do serviço e responsabilidades operacionais.
- Diferença entre IaaS, PaaS e Serverless no contexto de responsabilidade compartilhada.
- Por que um serviço mais gerenciado não significa ausência de responsabilidades do cliente.
- Identificação de qual serviço transfere mais responsabilidades operacionais para a AWS.
9. Aplicação do modelo em outros serviços AWS
Prioridade: Alta
Amazon S3
- Responsabilidade da AWS pela infraestrutura de armazenamento.
- Responsabilidade do cliente pela configuração de permissões.
- Responsabilidade do cliente pelas políticas de acesso aos buckets.
- Configuração de acesso público e privado.
- Responsabilidade pela classificação e proteção dos objetos.
- Gerenciamento das configurações de criptografia.
Amazon DynamoDB
- Responsabilidade da AWS pela infraestrutura do banco de dados.
- Responsabilidade do cliente pelos dados armazenados.
- Responsabilidade do cliente pela configuração de permissões.
- Responsabilidade pela segurança das aplicações que acessam o banco.
10. Segurança e conformidade no modelo compartilhado
Prioridade: Alta
- Diferença entre segurança e conformidade.
- Responsabilidade da AWS pelas certificações de conformidade de sua infraestrutura.
- Responsabilidade do cliente pelo cumprimento dos requisitos aplicáveis às suas aplicações.
- Por que utilizar uma infraestrutura certificada não torna automaticamente a aplicação do cliente conforme.
- Conceito de controles de segurança herdados.
- AWS Artifact como fonte de relatórios e documentos de conformidade.
- Relação entre localização dos dados, requisitos regulatórios e responsabilidades do cliente.
- Papel da auditoria e da documentação na comprovação da conformidade.
11. Cenários práticos e questões situacionais
Prioridade: Essencial

Gerar flashcards baseados em cenários nos quais o estudante deve identificar se a responsabilidade pertence à AWS, ao cliente ou envolve atividades de ambos.

Cenários a explorar:
- Uma vulnerabilidade é descoberta no sistema operacional de uma instância EC2.
- Um servidor físico de um data center AWS apresenta falha.
- Um bucket S3 é configurado incorretamente e permite acesso público indevido.
- Uma aplicação executada no Lambda contém uma vulnerabilidade no código.
- Um usuário IAM recebe permissões excessivas.
- Uma falha de segurança é descoberta na infraestrutura de virtualização da AWS.
- Um banco de dados RDS possui credenciais fracas.
- Uma instância EC2 está executando uma versão desatualizada do Linux.
- Um usuário consegue acessar dados confidenciais devido a uma política IAM incorreta.
- Uma empresa armazena dados sensíveis sem implementar os controles de criptografia necessários.
- Uma vulnerabilidade é descoberta em uma biblioteca incluída no pacote de uma função Lambda.
- Uma empresa utiliza RDS, mas configura incorretamente as permissões de acesso ao banco.
- Uma empresa migra seu banco de dados de EC2 para RDS. Identificar quais responsabilidades operacionais mudam.
- Uma empresa migra uma aplicação de EC2 para Lambda. Identificar quais responsabilidades permanecem com o cliente.
- Uma empresa utiliza uma infraestrutura AWS com certificações de conformidade, mas sua aplicação viola requisitos regulatórios.
Recomendações para geração dos flashcards
Para otimizar a preparação para a certificação, sugiro utilizar a seguinte distribuição:
Tipo de flashcard	Proporção	Objetivo
Conceituais	25%	Memorizar definições e princípios fundamentais.
Identificação de responsabilidades	30%	Reconhecer o responsável por cada componente.
Comparativos	20%	Diferenciar responsabilidades entre EC2, RDS e Lambda.
Cenários práticos	25%	Desenvolver o raciocínio exigido nas questões da certificação.