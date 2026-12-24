---
description: "Tarefas executáveis para a funcionalidade de tradução de seleção na tela"
---

# Tarefas: Tradução de Seleção na Tela

**Entrada**: Documentos de design em `/specs/001-traducao-selecao-tela/`

**Pré-requisitos**: `plan.md` e `spec.md`; decisões e detalhes em `research.md`, `data-model.md` e `contracts/`.

**Testes**: Incluídos porque a especificação exige validação independente dos fluxos e a Constituição exige testes para regras críticas.

**Organização**: Tarefas agrupadas por história de usuário para permitir implementação e validação incremental.

## Fase 1: Setup (Infraestrutura Compartilhada)

**Objetivo**: Inicializar o workspace npm e os projetos definidos no plano.

- [X] T001 Criar o workspace npm com workspaces para `apps/desktop`, `apps/api` e `packages/contracts` em `package.json`
- [X] T002 [P] Configurar TypeScript estrito e referências dos pacotes em `tsconfig.json`
- [X] T003 [P] Configurar Vite, Electron e electron-builder para o aplicativo Windows em `apps/desktop/package.json` e `apps/desktop/vite.config.ts`
- [X] T004 [P] Configurar scripts e dependências do serviço Fastify em `apps/api/package.json` e `apps/api/tsconfig.json`
- [X] T005 [P] Configurar o pacote compartilhado Zod em `packages/contracts/package.json` e `packages/contracts/tsconfig.json`
- [X] T006 [P] Criar o projeto auxiliar Windows UI Automation para .NET 10 em `native/windows-selection-bridge/windows-selection-bridge.csproj`

## Fase 2: Fundacional (Pré-requisitos Bloqueantes)

**Objetivo**: Entregar os contratos, a infraestrutura da API e os componentes comuns de tradução e cota antes dos fluxos de usuário.

- [X] T007 [P] Definir schemas Zod compartilhados para códigos de idioma, cota, resultados e erros conforme `specs/001-traducao-selecao-tela/contracts/api-openapi.yaml` em `packages/contracts/src/index.ts`
- [X] T008 Configurar validação de ambiente, criação do Fastify, rate limit, limites de payload e redação de logs sem corpos nem `MachineGuid` bruto em `apps/api/src/app.ts` e `apps/api/src/plugins/`
- [X] T009 Definir `CotaAnonima` por HMAC do identificador do Windows, com `traducoesConcluidas` inteiro entre 0 e 20, `reservasAtivas` inteiro entre 0 e 20, `traducoesConcluidas + reservasAtivas <= 20`, e `ReservaDeCota` com estado `reservada`, `consumida` ou `liberada` em `apps/api/prisma/schema.prisma`
- [X] T010 Implementar migração PostgreSQL e índices para cota diária UTC e reservas sem conteúdo submetido em `apps/api/prisma/migrations/`
- [X] T011 [P] Testar concorrência, limite diário de 20 por identificador do Windows, isolamento entre identificadores, renovação UTC e liberação de reserva usando PostgreSQL Testcontainers em `apps/api/tests/integration/quota.test.ts`
- [X] T012 Implementar HMAC do identificador do Windows e reserva, consumo, liberação e expiração atômicos da cota em `apps/api/src/modules/quota/quota.repository.ts` e `apps/api/src/modules/quota/quota.service.ts`
- [X] T013 Implementar adaptador DeepL no servidor e serviço comum de tradução com detecção automática do idioma de origem em `apps/api/src/integrations/deepl/translator.ts` e `apps/api/src/modules/translation/translation.service.ts`
- [X] T014 [P] Testar respostas de saúde e formato público de erros sem expor detalhes internos em `apps/api/tests/integration/health.test.ts` e `apps/api/tests/unit/errors.test.ts`
- [X] T015 Implementar rota `GET /saude`, tratamento de erros e encerramento seguro do Fastify em `apps/api/src/routes/health.route.ts`, `apps/api/src/app.ts` e `apps/api/src/server.ts`
- [X] T016 Criar o processo principal, o preload isolado e a estrutura React/Vite com sandbox e validação de origem IPC em `apps/desktop/src/main/index.ts`, `apps/desktop/src/preload/index.ts` e `apps/desktop/src/renderer/`

**Ponto de verificação**: contratos, cota e infraestrutura comuns estão disponíveis; histórias podem começar.

## Fase 3: História de Usuário 1 - Traduzir texto selecionado (Prioridade: P1)

**Objetivo**: Detectar seleções compatíveis, mostrar um botão flutuante e traduzir apenas após ação explícita, exibindo o resultado no idioma de destino.

**Teste independente**: Selecionar texto em aplicativo compatível, confirmar que nenhum texto é enviado antes do clique e validar a tradução exibida no painel, inclusive após configurar um idioma de destino.

### Testes da História de Usuário 1

- [ ] T017 [P] [US1] Testar a rota de tradução, validação, resposta do DeepL, consumo/liberação da cota e acesso sem conta em `apps/api/tests/integration/translations.test.ts`
- [ ] T018 [P] [US1] Testar botão flutuante, envio somente após clique, cancelamento sem envio, painel de resultado e configuração de idioma em `apps/desktop/tests/unit/selection-flow.test.tsx`

### Implementação da História de Usuário 1

- [ ] T019 [US1] Implementar `POST /v1/traducoes` sem exigir conta, validando contrato e o identificador do Windows, reservando cota anônima e liberando-a em falhas em `apps/api/src/modules/translation/translation.route.ts`
- [ ] T020 [US1] Implementar a ponte UI Automation para acompanhar apenas bounds, consultar o texto selecionado somente após solicitação explícita e fornecer o `MachineGuid` ao processo principal sem expô-lo ao renderer em `native/windows-selection-bridge/Program.cs`
- [ ] T021 [US1] Integrar o auxiliar ao processo principal e publicar bounds da seleção sem ler seu texto em `apps/desktop/src/main/selection-monitor.ts`
- [ ] T022 [US1] Expor métodos IPC tipados e validados para bounds, leitura explícita e solicitação de tradução em `apps/desktop/src/preload/index.ts`
- [ ] T023 [US1] Implementar botão flutuante posicionado junto à seleção e acionamento explícito em `apps/desktop/src/renderer/components/FloatingTranslateButton.tsx`
- [ ] T024 [US1] Implementar chamada HTTPS pelo processo principal, enviar `X-Identificador-Dispositivo` e validar os argumentos recebidos do renderer em `apps/desktop/src/main/translation-client.ts`
- [ ] T025 [US1] Implementar painel com texto original, tradução, idioma detectado e mensagens claras de erro em `apps/desktop/src/renderer/components/TranslationPanel.tsx`
- [ ] T026 [US1] Implementar seletor de idioma com padrão `PT` e persistência local das preferências em `apps/desktop/src/renderer/components/LanguageSettings.tsx` e `apps/desktop/src/main/preferences.ts`

**Ponto de verificação**: tradução por seleção e configuração de idioma funcionam sem envio antes do clique.

## Fase 4: História de Usuário 2 - Traduzir texto por OCR (Prioridade: P2)

**Objetivo**: Permitir iniciar captura por região, cancelar sem envio e reconhecer/traduzir texto apenas da área confirmada.

**Teste independente**: Iniciar OCR sobre uma região com texto e validar o resultado; cancelar e confirmar ausência de envio; selecionar região sem texto e validar mensagem sem consumo de cota.

### Testes da História de Usuário 2

- [ ] T027 [P] [US2] Testar upload multipart, tipos/tamanho aceitos, imagem sem texto, erros e cota em `apps/api/tests/integration/ocr.test.ts`
- [ ] T028 [P] [US2] Testar início/cancelamento da seleção de região e confirmar que cancelar não captura nem envia imagem em `apps/desktop/tests/unit/ocr-flow.test.tsx`

### Implementação da História de Usuário 2

- [ ] T029 [US2] Implementar reconhecimento Tesseract.js em memória e rejeitar imagem sem texto antes de consumir cota em `apps/api/src/integrations/ocr/tesseract.ts`
- [ ] T030 [US2] Implementar `POST /v1/traducoes-ocr` com multipart limitado a PNG, JPEG ou WebP de até 5 MB e integração ao serviço comum de tradução em `apps/api/src/modules/ocr/ocr.route.ts`
- [ ] T031 [US2] Implementar overlay de seleção de região com ações confirmar e cancelar em `apps/desktop/src/renderer/components/RegionCaptureOverlay.tsx`
- [ ] T032 [US2] Capturar e recortar a região escolhida somente após confirmação explícita, mantendo a imagem em memória em `apps/desktop/src/main/screen-capture.ts`
- [ ] T033 [US2] Expor início, cancelamento e confirmação OCR por IPC tipado sem disponibilizar captura automática ao renderer em `apps/desktop/src/preload/index.ts`
- [ ] T034 [US2] Enviar a imagem confirmada e o idioma de destino pelo processo principal e apresentar reconhecimento, tradução e erros claros em `apps/desktop/src/main/ocr-client.ts` e `apps/desktop/src/renderer/components/TranslationPanel.tsx`

**Ponto de verificação**: OCR cancelável funciona e não envia imagem nem consome cota quando não há texto reconhecível.

## Fase 5: História de Usuário 3 - Manter o aplicativo disponível em segundo plano (Prioridade: P3)

**Objetivo**: Manter o aplicativo ativo na bandeja ao fechar a janela, permitir reabrir o painel e encerrar completamente pelo menu.

**Teste independente**: Iniciar o aplicativo, fechar a janela, reabri-la pela bandeja, alterar o idioma e confirmar que o encerramento para a observação de seleções.

### Testes da História de Usuário 3

- [ ] T035 [P] [US3] Testar ciclo de vida da bandeja, ocultação/reabertura da janela, persistência de preferência e da identidade de cota após reinício/reinstalação do aplicativo, e encerramento em `apps/desktop/tests/e2e/tray-lifecycle.spec.ts`

### Implementação da História de Usuário 3

- [ ] T036 [P] [US3] Criar ícone e menu da bandeja com ações para abrir painel, acessar configurações e encerrar em `apps/desktop/src/main/tray.ts`
- [ ] T037 [P] [US3] Alterar o fechamento da janela para ocultar o painel e manter a aplicação/observador ativos até o encerramento explícito em `apps/desktop/src/main/window-lifecycle.ts`
- [ ] T038 [US3] Conectar a ação de configurações da bandeja ao seletor de idioma e encerrar o auxiliar UI Automation ao sair em `apps/desktop/src/main/index.ts`

**Ponto de verificação**: painel e configurações continuam acessíveis pela bandeja e encerrar interrompe a observação.

## Fase 6: Polimento e preocupações transversais

**Objetivo**: Preparar validação ponta a ponta, qualidade do OCR, privacidade, documentação operacional e empacotamento Windows.

- [ ] T039 [P] Documentar instalação, variáveis de ambiente, execução segura e uso/limitações do identificador do Windows sem versionar segredos em `README.md` e `apps/api/.env.example`
- [ ] T040 [P] Adicionar testes Playwright dos fluxos Electron de seleção, OCR cancelado e bandeja em `apps/desktop/tests/e2e/`
- [ ] T041 Medir o p90 entre clique e tradução exibida e registrar procedimento de validação de CS-010 em `apps/desktop/tests/performance/selection-translation.perf.ts`
- [ ] T042 Configurar compilação do auxiliar .NET e empacotamento Windows do Electron em `apps/desktop/electron-builder.yml` e `apps/desktop/package.json`
- [ ] T043 Executar e validar a verificação de tipos, o linter, os testes aplicáveis e os comandos/cenários do guia de preparação e entrega em `specs/001-traducao-selecao-tela/quickstart.md`
- [ ] T044 [P] Definir um conjunto reproduzível de imagens OCR, referências de texto e critério para “texto legível”; automatizar a medição do limiar de 80% de CS-002 em `apps/api/tests/integration/ocr-benchmark.test.ts`
- [ ] T045 [P] Verificar em testes de integração que textos, imagens e traduções não permanecem no banco, disco ou logs após as solicitações e que o valor bruto do identificador do Windows não é armazenado nem registrado, conforme CS-007 e CS-012, em `apps/api/tests/integration/data-retention.test.ts`

## Dependências e ordem de execução

### Estratégia de branches por fase

Cada fase deve ser implementada em uma branch própria, usando o padrão
`001-traducao-selecao-tela/<fase>`:

| Fase | Branch |
|---|---|
| Setup | `001-traducao-selecao-tela/setup` |
| Fundacional | `001-traducao-selecao-tela/fundacional` |
| História de Usuário 1 | `001-traducao-selecao-tela/us1` |
| História de Usuário 2 | `001-traducao-selecao-tela/us2` |
| História de Usuário 3 | `001-traducao-selecao-tela/us3` |
| Polimento | `001-traducao-selecao-tela/polimento` |

Cada branch deve partir da branch de integração com suas fases pré-requisito já incorporadas.
US1 e US2 podem partir da mesma base Fundacional e avançar em paralelo; US3 parte da base
com US1 integrada. Polimento parte da base com as histórias necessárias integradas.

### Dependências de fases

- **Setup (Fase 1)**: sem dependências; T002–T006 podem ser executadas em paralelo após T001.
- **Fundacional (Fase 2)**: depende do Setup; T011 e T014 são testes paralelizáveis quando seus alvos estiverem definidos. Esta fase bloqueia as histórias.
- **US1 (Fase 3)**: depende da Fase 2.
- **US2 (Fase 4)**: depende da Fase 2 e do serviço comum de tradução/cota estabelecido no Fundacional; é independente de US1.
- **US3 (Fase 5)**: depende da estrutura desktop da Fase 2 e dos métodos de preferências/painel entregues em US1.
- **Polimento (Fase 6)**: depende das histórias que serão entregues; documentação e medições podem ser preparadas em paralelo.

### Dependências entre histórias

- **US1 (P1)**: pode iniciar após a Fase 2; não depende de outra história.
- **US2 (P2)**: pode iniciar após a Fase 2; reutiliza serviço comum de tradução e cota, sem depender de US1.
- **US3 (P3)**: pode iniciar após a US1, pois usa suas configurações e painel.

### Oportunidades de paralelismo

- T002–T006 podem avançar em paralelo após a criação do workspace.
- T007 e T009 podem avançar em paralelo; T011 e T014 podem ser escritos em paralelo com seus módulos correspondentes.
- Em US1, T017 e T018 são testes em arquivos distintos; a implementação da rota, auxiliar Windows e UI pode ser distribuída por componentes, respeitando a ordem dos contratos IPC.
- Em US2, T027 e T028 são independentes; backend OCR e overlay de captura podem avançar em paralelo após os contratos comuns.
- Em US3, após US1 e o teste T035, T036 e T037 podem avançar em paralelo em arquivos distintos; T038 integra os dois fluxos.
- US1 e US2 podem ser implementadas em paralelo após a Fase 2. US3 começa após US1.
- T039 e T040 podem avançar em paralelo às validações de desempenho e empacotamento quando as funcionalidades estiverem prontas.

## Estratégia de implementação

### MVP primeiro (US1 e suporte mínimo da aplicação)

1. Concluir Setup e Fundacional.
2. Concluir US1: detecção sem leitura antecipada, tradução acionada pelo usuário, painel e idioma configurável persistente.
3. Implementar o ciclo mínimo da bandeja e do encerramento (T036–T038), necessários para cumprir RF-001 e RF-018.
4. Validar US1 independentemente e medir a latência de seleção conforme CS-010.
5. Entregar o MVP somente após atender os requisitos de privacidade, cota, fluxo principal e disponibilidade pela bandeja.

### Entrega incremental

1. Setup + Fundacional: workspace, contratos, API comum e cota transacional.
2. US1: fluxo principal de seleção e tradução.
3. US2: captura explícita por região, OCR e tradução.
4. US3: bandeja, acesso persistente e encerramento.
5. Polimento: validação, medição de desempenho e empacotamento Windows.

### Formato das tarefas

Todas as tarefas usam checkbox, ID sequencial, marcador `[P]` somente quando paralelizáveis, marcador da história nas fases de usuário e caminho de arquivo explícito.
