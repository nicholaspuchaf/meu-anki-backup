# Well-Architected e responsabilidade compartilhada por serviço

Material criado com a skill `meu-anki-flashcards`, com base na [página solicitada do Pilar Segurança](https://docs.aws.amazon.com/pt_br/wellarchitected/latest/security-pillar/shared-responsibility.html) e na lista de 50 serviços fornecida pelo usuário. A revisão utilizou documentação oficial AWS consultada em 2026-10-27.

## Arquivo para importar

[flashcards.json](flashcards.json) contém **64 notas que geram 65 cartões de revisão**: 14 notas sobre fundamentos e controles, mais uma nota para cada um dos 50 serviços. Há 60 notas de pergunta/resposta, 3 de identificação de erro e 1 de lacunas com duas variantes. O arquivo tem menos de 100 notas e pode ser importado de uma vez.

No Android ou desktop, use **Biblioteca → Importar cartões** e selecione apenas `flashcards.json`. A importação acrescenta conteúdo e preserva a biblioteca existente. Não use Restaurar backup para esse arquivo. O manifesto `coverage.json` é documentação, não um pacote de cartões.

As coleções ficam em `aws-cloud-practioner/dominio 2/12. Well-Architected e responsabilidade por serviço`, com subcoleções de fundamentos e das sete categorias solicitadas. O arquivo apresenta fundamentos antes dos serviços; a agenda do aplicativo define a ordem posterior das revisões.

## Formato e cuidados pedagógicos

Cada frente de serviço identifica seu nome e as modalidades relevantes, pedindo a divisão de responsabilidade e o nível de gerenciamento. O verso apresenta **Modelo**, **AWS**, **Cliente**, **Por quê** e **O que faz**, com uma descrição básica da função do serviço. As perguntas são independentes do título, que permanece apenas como metadado para organização no aplicativo.

Os rótulos da tabela do usuário não foram tratados como uma taxonomia oficial exclusiva: um serviço pode ser simultaneamente gerenciado, abstraído e serverless. A divisão concreta de responsabilidades é o critério de acerto, não apenas decorar uma cor ou uma palavra.

Ajustes relevantes:

- **EC2 Auto Scaling:** tratado como mecanismo gerenciado de escalabilidade, separado da administração das instâncias EC2. [Documentação](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html).
- **EFS:** apresentado também como serverless, além de gerenciado. [Documentação](https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html).
- **VPC, IAM e WAF:** controles definidos pelo cliente não significam que toda a infraestrutura desses serviços seja administrada por ele. Essa distinção se apoia nas categorias de controles do [modelo compartilhado](https://aws.amazon.com/compliance/shared-responsibility-model/).
- **ECS e EKS:** diferenciadas as responsabilidades da infraestrutura de execução. EKS Auto Mode e managed node groups não foram equiparados a nós autogerenciados. [ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/security-shared-model.html), [EKS](https://docs.aws.amazon.com/eks/latest/best-practices/security.html), [Auto Mode](https://docs.aws.amazon.com/eks/latest/userguide/automode.html).
- **Lambda e Elastic Beanstalk:** explicitadas dependências, modalidades e configuração de atualização; a questão de Beanstalk delimita um ambiente Standard. [Lambda](https://docs.aws.amazon.com/lambda/latest/dg/runtime-management-shared.html), [Beanstalk](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/platforms-shared-responsibility.html).
- **RDS, ElastiCache e outros bancos:** manutenção gerenciada não foi resumida a «a AWS faz todas as atualizações sem ação do cliente». As condições são parte da resposta. [Guia solicitado](https://docs.aws.amazon.com/pt_br/wellarchitected/latest/security-pillar/shared-responsibility.html), [ElastiCache](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/WhatIs.html).
- **S3 Glacier:** o cartão trata explicitamente das classes de arquivamento do S3. [Documentação](https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html).
- **Inspector, GuardDuty e Config:** detecção ou avaliação não foi confundida com correção automática de todos os problemas do cliente. [Inspector](https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html), [GuardDuty](https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html), [Config](https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html).

## Cobertura dos fundamentos

A página solicitada orienta especialmente os cartões de manutenção 9–12. Os fundamentos gerais e as categorias de controle também foram conferidos no [modelo compartilhado AWS](https://aws.amazon.com/compliance/shared-responsibility-model/) e no [whitepaper Risk and Compliance](https://docs.aws.amazon.com/whitepapers/latest/aws-risk-and-compliance/shared-responsibility-model.html). As explicações são paráfrases de estudo, sem reprodução de questões de exame.

| Posição no JSON | Cartão | Tema |
| ---: | --- | --- |
| 1 | As duas camadas | conceitos |
| 2 | O serviço muda a divisão | conceitos |
| 3 | Duas camadas de sistema operacional | ec2 |
| 4 | Controles herdados | controles |
| 5 | Um controle em camadas distintas | controles |
| 6 | Quem configura o quê? | controles |
| 7 | Treinamento de segurança | controles |
| 8 | Uma exigência da aplicação | controles |
| 9 | Preparar um patch gerenciado | manutencao |
| 10 | A manutenção exige uma ação | manutencao |
| 11 | Patches transparentes | manutencao |
| 12 | Consultar a regra específica | manutencao |
| 13 | Evidência e conformidade | conformidade |
| 14 | Rótulos não bastam | classificacao |

## Cobertura dos 50 serviços

Cada número da lista original corresponde a exatamente uma nota. O manifesto [coverage.json](coverage.json) registra posições e fontes adicionais para modalidades específicas. As referências abaixo sustentam a função básica de cada serviço e ajudam a conferir suas condições de uso.

| Número solicitado | Serviço | Posição no JSON | Categoria | Referência oficial |
| ---: | --- | ---: | --- | --- |
| 1 | Amazon EC2 | 15 | Computação | [AWS](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html) |
| 2 | AWS Lambda | 16 | Computação | [AWS](https://docs.aws.amazon.com/lambda/latest/dg/runtime-management-shared.html) |
| 3 | Amazon ECS | 17 | Computação | [AWS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/security-shared-model.html) |
| 4 | Amazon EKS | 18 | Computação | [AWS](https://docs.aws.amazon.com/eks/latest/best-practices/security.html) |
| 5 | AWS Fargate | 19 | Computação | [AWS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html) |
| 6 | Amazon Lightsail | 20 | Computação | [AWS](https://docs.aws.amazon.com/lightsail/latest/userguide/what-is-amazon-lightsail.html) |
| 7 | AWS Elastic Beanstalk | 21 | Computação | [AWS](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/platforms-shared-responsibility.html) |
| 8 | Amazon EC2 Auto Scaling | 22 | Computação | [AWS](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html) |
| 9 | Amazon ECR | 23 | Computação | [AWS](https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html) |
| 10 | AWS Batch | 24 | Computação | [AWS](https://docs.aws.amazon.com/batch/latest/userguide/what-is-batch.html) |
| 11 | Amazon S3 | 25 | Armazenamento | [AWS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html) |
| 12 | Amazon EBS | 26 | Armazenamento | [AWS](https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html) |
| 13 | Amazon EFS | 27 | Armazenamento | [AWS](https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html) |
| 14 | Amazon S3 Glacier | 28 | Armazenamento | [AWS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html) |
| 15 | AWS Storage Gateway | 29 | Armazenamento | [AWS](https://docs.aws.amazon.com/storagegateway/latest/vgw/WhatIsStorageGateway.html) |
| 16 | AWS Backup | 30 | Armazenamento | [AWS](https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html) |
| 17 | Amazon FSx | 31 | Armazenamento | [AWS](https://docs.aws.amazon.com/fsx/latest/WindowsGuide/what-is.html) |
| 18 | Amazon RDS | 32 | Bancos de dados | [AWS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html) |
| 19 | Amazon Aurora | 33 | Bancos de dados | [AWS](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/CHAP_AuroraOverview.html) |
| 20 | Amazon DynamoDB | 34 | Bancos de dados | [AWS](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html) |
| 21 | Amazon ElastiCache | 35 | Bancos de dados | [AWS](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/WhatIs.html) |
| 22 | Amazon Redshift | 36 | Bancos de dados | [AWS](https://docs.aws.amazon.com/redshift/latest/mgmt/welcome.html) |
| 23 | Amazon DocumentDB | 37 | Bancos de dados | [AWS](https://docs.aws.amazon.com/documentdb/latest/devguide/what-is.html) |
| 24 | Amazon Neptune | 38 | Bancos de dados | [AWS](https://docs.aws.amazon.com/neptune/latest/userguide/intro.html) |
| 25 | Amazon MemoryDB | 39 | Bancos de dados | [AWS](https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html) |
| 26 | Amazon VPC | 40 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html) |
| 27 | Amazon Route 53 | 41 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html) |
| 28 | Amazon CloudFront | 42 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html) |
| 29 | Elastic Load Balancing | 43 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html) |
| 30 | Amazon API Gateway | 44 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/apigateway/latest/developerguide/welcome.html) |
| 31 | AWS Direct Connect | 45 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html) |
| 32 | AWS Site-to-Site VPN | 46 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/vpn/latest/s2svpn/VPC_VPN.html) |
| 33 | AWS Transit Gateway | 47 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html) |
| 34 | AWS Global Accelerator | 48 | Redes e distribuição | [AWS](https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html) |
| 35 | AWS IAM | 49 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html) |
| 36 | AWS KMS | 50 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/kms/latest/developerguide/overview.html) |
| 37 | AWS WAF | 51 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html) |
| 38 | AWS Shield | 52 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/waf/latest/developerguide/shield-chapter.html) |
| 39 | Amazon GuardDuty | 53 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html) |
| 40 | Amazon Inspector | 54 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html) |
| 41 | AWS Secrets Manager | 55 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html) |
| 42 | Amazon Cognito | 56 | Segurança e identidade | [AWS](https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html) |
| 43 | Amazon CloudWatch | 57 | Monitoramento e governança | [AWS](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html) |
| 44 | AWS CloudTrail | 58 | Monitoramento e governança | [AWS](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html) |
| 45 | AWS Config | 59 | Monitoramento e governança | [AWS](https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html) |
| 46 | AWS Organizations | 60 | Monitoramento e governança | [AWS](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html) |
| 47 | AWS Systems Manager | 61 | Monitoramento e governança | [AWS](https://docs.aws.amazon.com/systems-manager/latest/userguide/what-is-systems-manager.html) |
| 48 | Amazon SQS | 62 | Integração e mensageria | [AWS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html) |
| 49 | Amazon SNS | 63 | Integração e mensageria | [AWS](https://docs.aws.amazon.com/sns/latest/dg/welcome.html) |
| 50 | Amazon EventBridge | 64 | Integração e mensageria | [AWS](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html) |

## Verificação

O pacote passou pelo validador Rust da skill. A conferência de cobertura verificou 50 números de serviço distintos, de 1 a 50, sem lacunas; todas as respostas de serviço contêm as cinco seções esperadas. Não há duplicatas exatas de pergunta e resposta dentro do pacote. Não foram gerados IDs, datas de revisão, dificuldade ou histórico pela IA.

