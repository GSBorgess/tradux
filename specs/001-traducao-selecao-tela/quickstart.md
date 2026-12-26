# Guia de Validação: Tradução de Seleção na Tela

Este guia define como validar a implementação após a criação do workspace. Os comandos abaixo são os scripts que a implementação deverá expor no `package.json`; eles não existem ainda neste repositório, que atualmente contém apenas artefatos da especificação.

## Pré-requisitos

- Windows 10 ou posterior.
- Node.js 24 LTS e npm.
- .NET 10 SDK para compilar o auxiliar UI Automation.
- Docker Desktop em execução para os testes PostgreSQL com Testcontainers.
- Uma chave DeepL API Pro somente para o teste manual de integração real; ela nunca deve ser colocada no cliente ou no repositório.

## Preparação

1. Instale as dependências do workspace:

   ```powershell
   npm ci
   ```

2. Compile o auxiliar de seleção do Windows:

   ```powershell
   npm --workspace @tradutor/desktop run build:bridge
   ```

3. Crie `apps/api/.env` a partir do exemplo e configure `DATABASE_URL`, `DEVICE_HMAC_SECRET`, `DEEPL_AUTH_KEY` e `DEEPL_API_URL`. Use PostgreSQL local ou um banco de desenvolvimento dedicado. Mantenha os segredos fora do controle de versão. Os testes automatizados devem substituir os adaptadores externos e não exigem uma chave DeepL.

4. Execute as migrações locais e inicie o ambiente:

   ```powershell
   npm run banco-migrar
   npm run desenvolver
   ```

   Antes de iniciar o aplicativo desktop, defina `TRADUX_API_URL` com a origem
   HTTPS da API, sem caminho adicional:

   ```powershell
   $env:TRADUX_API_URL = "https://api.seudominio"
   ```

## Verificações Automatizadas

Em outro terminal, execute:

```powershell
npm run verificar-tipos
npm run verificar-estilo
npm test
npm run testes-e2e
```

Resultados esperados:

- TypeScript estrito e lint sem erros.
- Testes unitários verificam validação, estados da UI, reserva/liberação da cota e mensagens de erro.
- Testes de integração iniciam PostgreSQL descartável, verificam concorrência da cota, limite de 20 e renovação diária UTC.
- Testes Electron em Windows verificam bandeja, abrir/ocultar painel, acionamento por seleção, cancelamento de OCR e encerramento.
- Os testes não registram ou guardam texto de amostra, imagens, chaves ou resultados fora da memória da requisição.

## Cenários de Aceitação Manuais

1. **Seleção e consentimento**: selecione texto em um aplicativo compatível. Confirme que o botão aparece, que nenhuma requisição é enviada antes do clique e que a tradução aparece no painel depois do clique. Se o botão não aparecer, mantenha o texto selecionado e pressione `Ctrl+Shift+T`; confirme a tradução e que o conteúdo anterior da área de transferência foi restaurado.
2. **Idioma**: altere o idioma de destino, feche e reabra o aplicativo pela bandeja e confirme que a preferência persiste.
3. **OCR cancelado**: inicie o OCR, cancele a escolha de região e confirme que nenhuma imagem foi enviada.
4. **OCR com texto**: escolha uma região legível e confirme texto reconhecido e tradução; confirme também que o conteúdo não aparece em logs nem em registros PostgreSQL.
5. **OCR sem texto**: escolha uma região sem texto e confirme mensagem de nova tentativa e nenhuma unidade de cota consumida.
6. **Cota**: faça 20 traduções concluídas e confirme bloqueio na próxima; valide `renovaEm`, a mensagem e a continuidade da cota após reiniciar o aplicativo.
7. **Falha do provedor**: simule indisponibilidade e confirme erro claro, possibilidade de nova tentativa e liberação da reserva.
8. **Desempenho**: com um provedor de teste/staging e tráfego representativo, medir do clique à apresentação da tradução; pelo menos 90% das solicitações de texto devem concluir em até 3 segundos. Executar com DeepL real como smoke opcional antes de publicar, não em cada CI.

## Empacotamento

Em um runner Windows, validar o instalador com:

```powershell
npm run empacotar-windows
```

Confirmar instalação, criação do ícone de bandeja, início após abrir, fechamento da janela sem encerrar o processo e encerramento completo pelo menu da bandeja.
