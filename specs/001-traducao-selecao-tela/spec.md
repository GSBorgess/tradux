# Especificação da Funcionalidade: Tradução de Seleção na Tela

**Ramo da funcionalidade**: `001-traducao-selecao-tela`

**Criada**: 2026-12-16

**Status**: Rascunho

**Entrada**: Descrição do usuário: "Aplicativo para Windows, ativo em segundo plano e com ícone na bandeja. Ao selecionar texto com o mouse, aparece um botão flutuante junto à seleção. Ao clicar, o texto é enviado ao backend para tradução e o resultado aparece em um painel. O idioma de destino padrão é português e pode ser configurado. Para texto em imagens ou jogos, o usuário pode selecionar uma região da tela e usar OCR."

## Clarificações

### Session 2026-12-17

- Q: Por quanto tempo o serviço pode reter o texto selecionado ou a imagem enviada para tradução e OCR? → A: Processar apenas durante a solicitação e não manter o conteúdo depois da resposta.
- Q: Como a cota anônima deve acompanhar o uso quando o aplicativo é fechado e aberto novamente? → A: A cota fica associada ao dispositivo e persiste após fechar e reabrir o aplicativo.
- Q: Quando uma cota anônima esgotada deve voltar a permitir traduções gratuitas? → A: A cota se renova diariamente.
- Q: Em quanto tempo a tradução de texto selecionado deve aparecer para a maioria dos usuários, após o acionamento do botão? → A: Até 3 segundos em pelo menos 90% das solicitações de texto.
- Q: Quantas traduções gratuitas por dispositivo devem estar disponíveis a cada dia? → A: 20 traduções por dia.

## Cenários de Usuário e Testes *(obrigatório)*

### História de Usuário 1 - Traduzir texto selecionado (Prioridade: P1)

Uma pessoa usa o aplicativo no Windows, seleciona texto exposto por um programa compatível e
aciona o botão flutuante exibido junto à seleção. O texto só é enviado para tradução depois
do acionamento. O aplicativo detecta o idioma original automaticamente e apresenta a tradução
em português ou no idioma configurado como destino. Quando a seleção não for detectada pela
acessibilidade do Windows, a pessoa pode usar Ctrl+Shift+T; o aplicativo copia temporariamente
a seleção, tenta restaurar a área de transferência anterior e inicia a tradução após o atalho.

**Por que esta prioridade**: Esta é a experiência principal da funcionalidade e entrega
diretamente a tradução rápida em aplicativos compatíveis.

**Teste independente**: Pode ser validada selecionando texto em um aplicativo compatível,
clicando no botão flutuante e confirmando que a tradução aparece no painel.

**Cenários de aceitação**:

1. **Dado** que o aplicativo está em execução em segundo plano e o usuário fez uma seleção
   reconhecida, **Quando** o botão flutuante é clicado, **Então** o texto é enviado para
   tradução e o resultado aparece no painel.
2. **Dado** que o idioma de destino está configurado como português, **Quando** uma seleção é
   traduzida, **Então** o idioma original é detectado automaticamente e o texto português é
   exibido.
3. **Dado** que o usuário alterou o idioma de destino, **Quando** uma nova seleção é traduzida,
   **Então** o painel apresenta o texto no idioma configurado.
4. **Dado** que o botão flutuante não aparece em um aplicativo, **Quando** o usuário pressiona
   Ctrl+Shift+T com texto selecionado e copiável, **Então** o texto é traduzido e o conteúdo
   anterior da área de transferência é restaurado.

---

### História de Usuário 2 - Traduzir texto por OCR (Prioridade: P2)

Uma pessoa encontra texto que não é acessível por seleção convencional, como texto em imagem
ou em certo jogo. Ela ativa a opção de captura por região, seleciona uma área da tela e envia
a imagem para reconhecimento textual. A tradução só ocorre após essa ação explícita.

**Por que esta prioridade**: O OCR amplia o alcance da tradução para situações em que o
Windows não permite obter o texto diretamente.

**Teste independente**: Pode ser validada acionando a captura por região sobre uma imagem
contendo texto e confirmando a leitura e a tradução no painel.

**Cenários de aceitação**:

1. **Dado** que o texto não pode ser obtido por seleção convencional, **Quando** o usuário
   inicia a captura e seleciona uma região, **Então** o aplicativo reconhece o texto visível
   e oferece a tradução.
2. **Dado** que o usuário abriu a opção de OCR, **Quando** ele cancelou a seleção da região,
   **Então** nenhuma imagem é enviada e o aplicativo retorna ao estado anterior.
3. **Dado** que uma região foi selecionada, **Quando** ela não contém texto reconhecível,
   **Então** o usuário recebe uma mensagem clara para tentar outra região.

---

### História de Usuário 3 - Manter o aplicativo disponível em segundo plano (Prioridade: P3)

Uma pessoa inicia o aplicativo uma vez e o mantém ativo pela bandeja do Windows. Ela pode
abrir o painel, alterar o idioma de destino e encerrar o aplicativo quando desejar.

**Por que esta prioridade**: A presença discreta em segundo plano torna o recurso imediato
sem exigir que o usuário mantenha uma janela principal aberta.

**Teste independente**: Pode ser validada iniciando o aplicativo, ocultando sua janela principal
e confirmando o acesso contínuo pelo ícone da bandeja.

**Cenários de aceitação**:

1. **Dado** que o aplicativo está em execução, **Quando** a janela principal é fechada,
   **Então** o aplicativo continua ativo pela bandeja.
2. **Dado** que o usuário abriu o aplicativo pela bandeja, **Quando** ele altera o idioma
   de destino, **Então** a configuração é aplicada às próximas traduções.
3. **Dado** que o usuário escolheu encerrar o aplicativo, **Quando** a ação é confirmada,
   **Então** o aplicativo para completamente e deixa de observar seleções.

---

### Casos Limite

- Uma seleção reconhecida não possui texto suficiente ou foi cancelada: nenhum texto é enviado.
- O idioma original não é detectado com confiança: o aplicativo informa a falha ou solicita
  outra tentativa sem apresentar tradução incorreta como conclusiva.
- O backend não está disponível: o usuário recebe uma mensagem clara e pode tentar novamente.
- A região selecionada é muito pequena ou não contém texto: o aplicativo não envia dados
  desnecessários e orienta uma nova seleção.
- O usuário excede a cota disponível: o aplicativo informa o limite atingido e permite agir
  novamente somente após a restauração da cota.
- O usuário não possui conta: todas as funções essenciais de tradução continuam disponíveis
  por identificação anônima da cota.
- A seleção ocorre em um aplicativo que não expõe seu texto: o aplicativo oferece a opção
  de iniciar a captura por região, mas só captura ou envia a imagem após ação explícita.

## Requisitos *(obrigatório)*

### Requisitos Funcionais

- **RF-001**: O sistema DEVE funcionar como aplicativo para Windows ativo em segundo plano
  e apresentar um ícone na bandeja.
- **RF-002**: O sistema DEVE detectar seleções de texto onde o aplicativo ou o Windows expuserem
  o texto ao sistema.
- **RF-003**: O sistema DEVE exibir um botão flutuante junto à seleção reconhecida.
- **RF-004**: O sistema DEVE enviar o texto selecionado ao backend somente após o usuário
  clicar explicitamente no botão flutuante.
- **RF-004a**: O sistema DEVE permitir iniciar a leitura e tradução de uma seleção copiável
  pelo atalho global Ctrl+Shift+T, usar a área de transferência apenas durante essa ação e
  restaurar seu conteúdo anterior após a leitura.
- **RF-006**: O sistema DEVE detectar automaticamente o idioma original do texto enviado.
- **RF-007**: O sistema DEVE usar português como idioma de destino padrão.
- **RF-008**: O usuário DEVE poder configurar o idioma de destino.
- **RF-009**: O sistema DEVE apresentar o resultado da tradução em um painel acessível.
- **RF-010**: O sistema DEVE permitir selecionar uma região da tela quando o texto não estiver
  acessível por seleção convencional.
- **RF-011**: O sistema NÃO DEVE capturar ou enviar uma imagem antes de o usuário iniciar
  explicitamente o OCR.
- **RF-012**: O sistema DEVE reconhecer texto da região selecionada e disponibilizar sua tradução.
- **RF-013**: O sistema DEVE permitir cancelar a seleção da região sem enviar dados.
- **RF-014**: O sistema DEVE funcionar publicamente sem exigir criação de conta.
- **RF-015**: O sistema DEVE limitar o uso gratuito por cotas anônimas e comunicar ao usuário
  quando uma cota estiver esgotada.
- **RF-016**: O sistema DEVE informar falhas de tradução, OCR, disponibilidade e cota de forma
  clara e sem detalhes internos.
- **RF-017**: O sistema DEVE manter as preferências de idioma configuradas pelo usuário entre
  execuções.
- **RF-018**: O sistema DEVE continuar observando seleções compatíveis enquanto estiver ativo
  e parar de fazê-lo quando for encerrado.
- **RF-019**: O serviço NÃO DEVE manter os textos selecionados ou as imagens enviadas para
  tradução e OCR depois de concluir a solicitação.
- **RF-020**: O sistema DEVE manter a cota anônima associada ao mesmo identificador do Windows
  entre execuções e reinstalações do aplicativo, sem exigir uma conta.
- **RF-021**: O sistema DEVE renovar diariamente a cota gratuita associada ao identificador do
  Windows.
- **RF-022**: O sistema DEVE disponibilizar até 20 traduções gratuitas por dia para cada
  identificador do Windows.
- **RF-023**: O sistema DEVE enviar o `MachineGuid` somente por HTTPS, não expô-lo ao renderer,
  e o serviço DEVE armazenar apenas seu HMAC, sem registrar o valor bruto.

### Entidades Principais *(incluído quando existem dados relevantes)*

- **Seleção de Texto**: Texto escolhido pelo usuário, idioma detectado e idioma de destino.
- **Captura OCR**: Região da tela acionada explicitamente pelo usuário e texto reconhecido.
- **Preferência do Usuário**: Idioma de destino e demais configurações locais persistentes.
- **Cota Anônima**: Limite de até 20 traduções gratuitas por dia associado ao identificador do
  Windows, sem exigir conta.
- **Resultado da Tradução**: Texto original, texto traduzido, idioma detectado e estado do
  processamento.

## Critérios de Sucesso *(obrigatório)*

### Resultados Mensuráveis

- **CS-001**: Pelo menos 90% das traduções iniciadas em aplicativos compatíveis são concluídas
  e exibidas ao usuário na primeira tentativa.
- **CS-002**: Pelo menos 80% das regiões contendo texto nítido podem ser convertidas em texto
  legível e encaminhadas à tradução.
- **CS-003**: Uma seleção ou captura cancelada nunca resulta em envio de texto ou imagem; os
  testes automatizados verificam todos os caminhos de cancelamento.
- **CS-004**: Pelo menos 90% dos usuários conseguem concluir uma tradução por seleção sem ajuda
  externa na primeira tentativa.
- **CS-005**: O idioma de destino configurado é aplicado a todas as próximas traduções,
  sem exigir reconfiguração em cada ação.
- **CS-006**: Quando a cota é atingida, pelo menos 95% dos usuários compreendem a razão da
  indisponibilidade pela mensagem apresentada.
- **CS-007**: Nenhum texto selecionado ou imagem enviada permanece armazenado pelo serviço
  após a conclusão da solicitação.
- **CS-008**: Após reiniciar ou reinstalar o aplicativo no mesmo Windows, a cota anônima
  permanece consistente sem exigir criação de conta.
- **CS-009**: Uma cota gratuita esgotada volta a permitir traduções na renovação diária.
- **CS-010**: Pelo menos 90% das traduções de texto selecionado são exibidas em até 3 segundos
  após o acionamento do botão.
- **CS-011**: Cada identificador do Windows pode concluir até 20 traduções gratuitas por dia,
  com a cota renovada diariamente.
- **CS-012**: O serviço não armazena nem registra o `MachineGuid` bruto; somente seu HMAC é
  persistido para aplicar a cota.

## Premissas

- O usuário possui acesso à internet para tradução e reconhecimento textual.
- O Windows permite identificar seleções em aplicativos que expõem o texto ao sistema.
- Aplicativos que não expõem o texto devem ser atendidos pela alternativa OCR.
- O idioma original é determinado pelo serviço de tradução a partir do texto enviado.
- Para a cota anônima, “dispositivo” significa a instalação atual do Windows identificada por
  `MachineGuid`: a cota persiste após reinstalar o aplicativo, mas reinstalar ou redefinir o
  Windows pode gerar uma nova cota.
- A distribuição inicial é pública e não depende de contas de usuário.
- A captura por OCR é limitada às regiões escolhidas pelo usuário e não realiza monitoramento
  contínuo da tela.
