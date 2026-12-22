# Plano de Implementação: Tradução de Seleção na Tela

**Ramo**: `001-traducao-selecao-tela` | **Data**: 2026-12-17 | **Especificação**: [spec.md](./spec.md)

**Entrada**: Especificação da funcionalidade em `specs/001-traducao-selecao-tela/spec.md`

## Sumário

Aplicativo Windows com Electron, React e TypeScript, acompanhado de uma API Fastify hospedada. A aplicação de bandeja usa a UI Automation do Windows por meio de um pequeno processo auxiliar .NET para identificar a posição da seleção; o texto só é lido quando a pessoa aciona o botão flutuante. A captura de tela e o OCR também só começam após ação explícita. A API valida contratos compartilhados com Zod, usa DeepL API Pro para tradução, Tesseract.js para OCR e PostgreSQL para controlar a cota anônima. Texto e imagem são processados transitoriamente e não entram no banco nem nos logs.

## Contexto Técnico

**Linguagem/Versão**: TypeScript estrito; Node.js 24 LTS para a API; C# com .NET 10 LTS somente para a integração Windows UI Automation.

**Dependências principais**: React, Tailwind CSS, Zod, Node.js, Fastify, Prisma ORM e npm (preferências fornecidas pelo usuário); Electron, Vite, electron-builder, Tesseract.js, DeepL API Pro, `@fastify/multipart` e `@fastify/rate-limit` (escolhas do plano).

**Armazenamento**: PostgreSQL gerenciado no Render. O banco contém somente identificador anônimo derivado, contadores diários e reservas de cota; não guarda texto, imagens, traduções nem histórico.

**Testes**: Vitest para testes unitários e de integração; React Testing Library e `@testing-library/user-event` para componentes; Testcontainers para PostgreSQL real; Playwright para fluxos Electron de ponta a ponta. Os testes de UI Automation executam em Windows.

**Plataforma-alvo**: Aplicativo desktop para Windows 10 ou posterior; API Node.js pública por HTTPS.

**Tipo de projeto**: Aplicativo desktop + API web + pacote compartilhado de contratos + auxiliar nativo Windows.

**Metas de desempenho**: Pelo menos 90% das traduções de seleção exibidas em até 3 segundos após o clique (CS-010). OCR deve atingir a taxa de reconhecimento definida em CS-002; a especificação não estabelece limite de latência para OCR.

**Restrições**: Não capturar tela nem enviar texto/imagem antes da ação explícita; não persistir conteúdo submetido após a solicitação; 20 traduções por identificador do Windows em cada dia UTC; segredos de provedores somente no servidor; não registrar corpos nem identificadores brutos de requisição. O limite de 3 segundos deve ser validado na região dos usuários antes da publicação.

**Escala/escopo**: MVP de uma aplicação Windows, uma API e uma região. O volume de usuários não foi informado; monitorar uso e latência e dimensionar a partir de testes de carga, sem assumir uma meta de usuários inexistente.

## Decisões de Tecnologia Adicionadas

As tecnologias abaixo não estavam na lista fornecida pelo usuário. A implementação deve usar exatamente estas adições; opções alternativas estão registradas em [research.md](./research.md).

| Tecnologia adicionada | Uso |
|---|---|
| Electron | Bandeja, janelas flutuantes, captura de tela e integração com a interface React. |
| C# / .NET 10 LTS | Processo auxiliar mínimo para consumir eventos e padrões de seleção da Windows UI Automation. |
| Vite | Servir e compilar a interface React. |
| electron-builder | Empacotar e distribuir o aplicativo para Windows. |
| PostgreSQL | Persistir cota anônima compartilhada entre execuções. |
| Render | Hospedar a API e o PostgreSQL gerenciado na mesma região e rede privada. |
| DeepL API Pro | Serviço externo de tradução; a chave fica exclusivamente no servidor. |
| Tesseract.js | OCR executado no backend, sem enviar a imagem a um provedor OCR externo. |
| `@fastify/multipart` | Receber a imagem recortada com limites de tamanho e tipo. |
| `@fastify/rate-limit` | Limitar abuso das rotas públicas além da cota diária. |
| Vitest | Executor de testes unitários e de integração TypeScript. |
| React Testing Library | Testar componentes pela interação observável do usuário. |
| `@testing-library/user-event` | Simular interações de teclado e ponteiro nos testes React. |
| Playwright | Automatizar os principais fluxos da aplicação Electron em Windows. |
| Testcontainers para Node.js (`@testcontainers/postgresql`) | Subir PostgreSQL descartável para testes de integração. |
| Docker Engine / Docker Desktop | Executar os contêineres descartáveis do Testcontainers em desenvolvimento e CI. |

## Verificação da Constituição

| Princípio | Resultado | Aplicação no desenho |
|---|---|---|
| Arquitetura modular e responsabilidades estritas | PASS | UI, API, domínio, repositórios, contratos e auxiliar Windows ficam em limites próprios. |
| Segurança por padrão | PASS | Context isolation e sandbox no Electron; IPC validado; TLS; chave DeepL somente no servidor; validação Zod; corpos e conteúdo sensível removidos dos logs; limites de taxa. |
| Validação, erros e consistência | PASS | Contratos na borda; erros HTTP claros em português; reserva e confirmação da cota em transações; falhas de provedores não são convertidas em sucesso. |
| Qualidade, tipagem e testes | PASS | TypeScript estrito, testes de domínio/API/UI e PostgreSQL real nos testes que dependem de transações. |
| Documentação e padronização em português | PASS | Documentos desta funcionalidade em português; nomes técnicos de APIs e bibliotecas mantidos quando canônicos. |

## Estrutura do Projeto

```text
apps/
├── desktop/
│   ├── src/
│   │   ├── main/          # ciclo de vida, bandeja, janelas e chamadas HTTPS
│   │   ├── preload/       # ponte IPC mínima e tipada
│   │   └── renderer/      # React, Tailwind e fluxos de UI
│   └── tests/
│       ├── unit/
│       └── e2e/
├── api/
│   ├── prisma/            # schema e migrações PostgreSQL
│   ├── src/
│   │   ├── modules/       # tradução, OCR e cota
│   │   ├── plugins/       # configuração Fastify, limites e multipart
│   │   └── integrations/  # adaptadores DeepL e Tesseract.js
│   └── tests/
│       ├── unit/
│       └── integration/
native/
└── windows-selection-bridge/  # auxiliar C#/.NET para UI Automation
packages/
└── contracts/               # schemas Zod compartilhados e tipos da API

specs/001-traducao-selecao-tela/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── api-openapi.yaml
```

**Decisão de estrutura**: npm workspaces na raiz agrupam os dois aplicativos TypeScript e o pacote de contratos. O auxiliar .NET é um processo local separado, iniciado e encerrado pelo processo principal do Electron; não expõe porta de rede. A API não roda dentro do cliente desktop.

## Decisões de Operação e Comportamento

- O auxiliar Windows obtém o `MachineGuid` da instalação atual do Windows e o fornece somente ao processo principal para identificar a cota, nunca ao renderer. O cliente o envia à API por HTTPS; o servidor calcula um HMAC e usa somente esse HMAC como chave, sem armazenar nem registrar o valor bruto. Não é uma conta nem uma identidade física de hardware: a cota sobrevive à reinstalação do aplicativo, mas reinstalar ou redefinir o Windows pode gerar outro identificador; imagens clonadas do Windows podem compartilhar o mesmo valor.
- Uma cota corresponde a uma tradução concluída, seja por seleção ou OCR. Erros de validação, OCR sem texto ou falha do provedor liberam a reserva e não consomem uso.
- Para tornar “diariamente” determinístico no servidor, a janela renova à meia-noite UTC. A interface mostra o horário de renovação convertido para o fuso local.
- A reserva de cota é atômica para impedir que solicitações simultâneas ultrapassem o limite. Reservas interrompidas expiram e não guardam conteúdo.
- A seleção convencional usa UI Automation para acompanhar bounds sem ler o texto. O auxiliar lê a seleção atual somente depois do clique explícito; programas que não expõem texto oferecem o fluxo OCR, sem iniciar captura automaticamente.
- Na captura OCR, a imagem da região escolhida é enviada em memória à API; Tesseract.js processa a imagem e DeepL recebe apenas o texto reconhecido. Nenhum destes dados é gravado em banco, disco ou log.
- A UI principal faz chamadas à API pelo processo Electron, não diretamente pelo renderer. O renderer recebe apenas métodos IPC estritos, com validação do remetente e dos argumentos.

## Registro de Complexidade

Não há violações da Constituição. O auxiliar .NET é uma dependência de plataforma delimitada: a documentação da Microsoft descreve UI Automation como uma API de acessibilidade Windows, necessária para seleção em aplicações externas e não fornecida pela camada React.

**Reavaliação após o projeto**: PASS. A separação desktop/API/contratos/auxiliar preserva os limites de responsabilidade; o identificador anônimo e os provedores ficam protegidos conforme os princípios de segurança; as reservas de cota são transacionais; e os critérios de desempenho, dados transitórios e cenários de teste estão vinculados à especificação. Nenhuma exceção constitucional é necessária.
