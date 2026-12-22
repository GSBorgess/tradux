# Modelo de Dados: Tradução de Seleção na Tela

## Princípios

- Texto selecionado, tradução, imagem e texto reconhecido são dados transitórios; nenhum deles é persistido.
- Preferências ficam no dispositivo. O servidor guarda apenas um HMAC do `MachineGuid` do Windows e o estado mínimo da cota.
- O `MachineGuid` representa a instalação atual do Windows, não uma identidade física de hardware; permanece após reinstalar o aplicativo, mas pode mudar ao reinstalar ou redefinir o Windows.
- Datas de cota são avaliadas em UTC. Cada tradução concluída (seleção convencional ou OCR) consome uma unidade.

## Entidades Persistidas no PostgreSQL

### CotaAnônima

Representa o contador do identificador do Windows para a janela diária corrente.

| Campo | Tipo lógico | Restrições |
|---|---|---|
| `hashDispositivoWindows` | texto | Parte da chave primária composta; HMAC do `MachineGuid` usando segredo somente do servidor. |
| `dataUtc` | data | Parte da chave primária composta; data UTC da janela contabilizada. |
| `traducoesConcluidas` | inteiro | Entre 0 e 20; somente traduções concluídas. |
| `reservasAtivas` | inteiro | Entre 0 e 20; vagas em processamento, com `traducoesConcluidas + reservasAtivas <= 20`. |
| `atualizadoEm` | instante | Atualizado em cada reserva, conclusão ou liberação. |

Ao reservar, o serviço cria ou bloqueia a linha da data UTC corrente e incrementa `reservasAtivas` atomicamente. Na conclusão, decrementa a reserva e incrementa `traducoesConcluidas`; na falha, decrementa somente a reserva. Cada dia usa uma linha própria. Linhas antigas sem reservas ativas são removidas, preservando somente o necessário para a janela corrente e operações ainda em andamento.

### ReservaDeCota

Representa uma operação em andamento, sem conter conteúdo submetido.

| Campo | Tipo lógico | Restrições |
|---|---|---|
| `id` | UUID | Chave primária gerada para a tentativa. |
| `hashDispositivoWindows` | texto | Parte da chave estrangeira composta para `CotaAnônima`. |
| `dataUtc` | data | Dia em que a vaga foi reservada. |
| `estado` | enum | `reservada`, `consumida` ou `liberada`. |
| `criadoEm` | instante | Data de criação. |
| `expiraEm` | instante | Expiração curta para liberar reserva abandonada após queda do processo. |

**Transições**: `reservada → consumida` quando a tradução é concluída; `reservada → liberada` para erro de validação/processamento ou OCR sem texto. A chave estrangeira inclui `hashDispositivoWindows` e `dataUtc`. Reservas expiradas liberam `reservasAtivas` e não bloqueiam cota indefinidamente. Atualizações da cota e da reserva ocorrem em transação e impedem mais de 20 operações concluídas ou em andamento por dia.

## Dados Locais

### PreferênciaDoUsuário

| Campo | Tipo lógico | Restrições |
|---|---|---|
| `idiomaDestino` | código de idioma | Valor padrão `PT`; deve ser um idioma de destino suportado pelo serviço. |

O `MachineGuid` é obtido pelo auxiliar Windows e mantido somente em memória no processo principal enquanto a requisição é preparada. Não é uma credencial de autenticação nem é persistido pelo aplicativo.

## Dados Transitórios

### SeleçãoDeTexto

Texto obtido do controle ativo via UI Automation somente após o clique explícito. Mantido em memória para uma requisição; a resposta inclui texto original, tradução, idioma detectado, destino e estado. Não há histórico.

### CapturaOCR

Imagem recortada da região escolhida explicitamente; validada por tipo e tamanho, enviada em memória, processada por Tesseract.js e descartada ao terminar a requisição. Texto reconhecido segue o mesmo fluxo da seleção para tradução.

### ResultadoDaTradução

Resposta transitória da API com texto original, texto traduzido, idiomas e informação de quota. A interface pode exibi-la enquanto o painel está aberto, sem persistência no servidor.

## Regras de Validação e Consistência

- O `MachineGuid` deve ser um GUID válido; a API calcula seu HMAC antes de persistir a chave da cota e não registra o valor bruto.
- Idiomas de destino são códigos suportados e validados pelo schema compartilhado Zod.
- Texto vazio, acima do limite de entrada ou fora do formato esperado é rejeitado antes de reservar quota.
- OCR aceita somente imagens raster suportadas, limitadas a 5 MB; imagem inválida ou sem texto não consome quota.
- A reserva e o incremento final usam transações PostgreSQL; requisições simultâneas com o mesmo identificador do Windows não podem ultrapassar o limite.
- Respostas, corpos, imagens, identificadores brutos e chaves do provedor não são registrados em logs. A tabela de quota não contém texto, imagem, tradução, endereço de e-mail ou identificador de conta.
