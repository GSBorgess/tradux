# Pesquisa Técnica: Tradução de Seleção na Tela

**Data**: 2026-12-17
**Ramo**: `001-traducao-selecao-tela`

## Resumo das Decisões

### Aplicativo Windows e acesso à seleção

**Decisão**: Electron para o shell desktop e um processo auxiliar pequeno em C#/.NET para UI Automation.

**Motivo**: Electron fornece bandeja e janelas controláveis no processo principal, incluindo janelas auxiliares para o botão flutuante; `desktopCapturer` fornece fontes de tela/janela depois da ação explícita de OCR. A interface existente em React pode ser reaproveitada sem introduzir uma segunda UI. A UI Automation do Windows é a interface do sistema para consultar elementos e seleções de aplicações compatíveis; a ponte gerenciada fica isolada do renderer e do backend.

**Segurança**: O renderer carrega apenas arquivos locais, mantém `contextIsolation` e sandbox habilitados, não recebe integração Node direta e usa uma ponte preload mínima. O processo principal valida mensagens IPC e seu remetente. Nenhum texto é consultado antes do clique no botão; o auxiliar primeiro notifica bounds e consulta o texto atual somente após uma solicitação explícita.

**Alternativas consideradas**: Tauri oferece shell desktop mais leve, mas exigiria uma integração Rust para tray/captura e ainda precisaria da mesma ponte Windows UI Automation. Electron foi escolhido por alinhar melhor ao stack TypeScript/React e oferecer APIs diretas para tray e captura. O custo é maior tamanho de instalação e disciplina de segurança obrigatória.

### Banco de dados e hospedagem

**Decisão**: PostgreSQL gerenciado e serviço web pago no Render, ambos na mesma região, com conexão pela rede privada.

**Motivo**: A cota é compartilhada pelo backend entre execuções do aplicativo e precisa de atualização atômica sob concorrência. PostgreSQL fornece transações e restrições relacionais; Render documenta suporte a aplicações Node e recomenda colocar serviço e banco na mesma região. Um plano sempre ativo evita que o primeiro pedido após inatividade dependa de inicialização a frio, importante para a meta de 3 segundos.

**Região**: Começar na região Virginia do Render, a mais próxima entre as regiões atualmente documentadas para usuários no Brasil. Render não lista região sul-americana; a meta de latência deve ser medida em usuários reais. Se o p90 falhar, reavaliar a hospedagem antes do lançamento, sem alterar a API pública.

**Alternativas consideradas**: SQLite no cliente não coordena cotas entre reinstalações e não é autoridade de limite. Um serviço próprio PostgreSQL oferece mais controle regional, mas aumenta operação para o MVP. Neon/Render/Postgres permitem alcançar o desenho pretendido; Render foi escolhido por concentrar API e banco na mesma rede e simplificar operação.

### Tradução e OCR

**Decisão**: DeepL API Pro para tradução e Tesseract.js executado no backend para OCR.

**Motivo**: DeepL possui API HTTP e documentação oficial para a integração Node.js; a chave permanece no servidor. A página de segurança DeepL declara que textos não são armazenados nem usados para treinamento sem consentimento. Antes de lançamento, confirmar que os termos do plano/API contratado cobrem o fluxo e a retenção exigidos. Tesseract.js executa OCR em JavaScript/WebAssembly no Node, evitando encaminhar imagens a outro fornecedor.

**Alternativas consideradas**: Um serviço OCR gerenciado poderia elevar desempenho e reduzir CPU, mas adicionaria outro processador externo de imagens e uma análise de retenção/contrato. OCR local no cliente reduziria o envio de imagens, mas diverge do fluxo especificado de reconhecimento no backend. Tesseract.js mantém o MVP autocontido, com o custo de maior uso de CPU e necessidade de medir a meta de reconhecimento de CS-002.

**Tratamento de falhas**: Falhas `429` e `5xx` do provedor podem ser comunicadas como indisponibilidade e permitir nova tentativa; não repetir automaticamente solicitações de tradução. Nunca repetir erros de cota ou de entrada inválida. A API converte erros do provedor em mensagens públicas claras e mantém detalhes internos fora da resposta.

### Testes

**Decisão**: Vitest como executor comum; React Testing Library para UI; `fastify.inject()` para rotas; Testcontainers com PostgreSQL para integração real; Playwright para os fluxos desktop.

**Motivo**: Vitest integra-se com Vite/TypeScript. React Testing Library verifica a interface por interações observáveis. Fastify oferece injeção HTTP sem abrir uma porta real. Testcontainers cria banco descartável para validar concorrência, transações e renovações sem simular SQL. Playwright consegue iniciar e controlar Electron, mas sua documentação classifica o suporte Electron como experimental; manter esses testes pequenos e complementá-los com testes manuais/automatizados em Windows para bandeja, UI Automation e captura.

**Estratégia de CI**: testes unitários, de componentes e API com provedores substituídos; testes PostgreSQL em contêiner; smoke Electron em runner Windows. Testes ao vivo com DeepL e a medição de p90 são opt-in, usam segredo de ambiente e nunca são requisito para testes locais.

## Premissas de Planejamento

- “Dispositivo” significa uma instalação do aplicativo identificada por UUID aleatório local, não uma impressão digital física. A pessoa pode reiniciar o aplicativo e preservar a cota; reinstalar ou remover os dados locais pode criar outro identificador. O limite anônimo é uma proteção de uso justo, não um mecanismo forte contra abuso.
- Uma tradução concluída conta como um uso, incluindo OCR seguido de tradução. Falhas e OCR sem texto não contam; o servidor reserva uma vaga atomicamente e a libera quando o processamento falha.
- O período diário é o dia UTC; a API devolve `renovaEm` e o cliente converte para o fuso local.
- Região, limites de payload e dimensionamento final dependem de testes com usuários e carga; o volume esperado de usuários não foi informado.
- O objetivo de retenção aplica-se a texto, imagens e traduções. Logs guardam somente metadados operacionais, códigos de erro e identificadores de solicitação; não guardam corpos, cabeçalhos de identificação nem conteúdo do provedor.

## Referências

- [Electron: Tray](https://www.electronjs.org/docs/latest/api/tray) — ícone, menu e eventos da bandeja.
- [Electron: BrowserWindow](https://www.electronjs.org/docs/latest/api/browser-window) e [personalização de janelas](https://www.electronjs.org/docs/latest/tutorial/window-customization) — janelas auxiliares.
- [Electron: desktopCapturer](https://www.electronjs.org/docs/latest/api/desktop-capturer) — fontes de tela/janela.
- [Electron: segurança](https://www.electronjs.org/docs/latest/tutorial/security) — isolamento, sandbox, IPC e conteúdo local.
- [Microsoft: UI Automation Win32](https://learn.microsoft.com/en-us/windows/win32/winauto/entry-uiauto-win32) e [UI Automation gerenciada](https://learn.microsoft.com/en-us/dotnet/framework/ui-automation/) — acesso programático à UI Windows.
- [Microsoft: `AutomationElement` para Windows Desktop 10](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.automationelement?view=windowsdesktop-10.0) — API gerenciada também documentada para .NET 10.
- [Render: serviços web](https://render.com/docs/web-services), [PostgreSQL](https://render.com/docs/postgresql-creating-connecting) e [regiões](https://render.com/docs/regions) — execução Node, banco gerenciado, rede/região.
- [DeepL API: início rápido](https://developers.deepl.com/docs/getting-started/quickstart) e [segurança de dados Pro](https://www.deepl.com/en/pro-data-security) — endpoint, autenticação e declaração de tratamento de texto.
- [Tesseract.js](https://github.com/naptha/tesseract.js) — OCR JavaScript/WebAssembly e suporte a múltiplos idiomas.
- [Vitest](https://vitest.dev/guide/) e [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) — runner e testes orientados ao usuário.
- [Fastify: testes](https://fastify.dev/docs/latest/Guides/Testing/) — `fastify.inject()` para teste de rotas.
- [Playwright: Electron](https://playwright.dev/docs/api/class-electron) — automação Electron, atualmente experimental.
- [Testcontainers para Node.js](https://node.testcontainers.org/) — dependências descartáveis em contêiner para testes.
- [Prisma: transações](https://www.prisma.io/docs/orm/fundamentals/transactions) — consistência para operações que atualizam quota/reserva.
