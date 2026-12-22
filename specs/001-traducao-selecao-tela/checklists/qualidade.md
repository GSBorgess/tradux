# Checklist de Qualidade dos Requisitos: Tradução de Seleção na Tela

**Finalidade**: Avaliar clareza, completude, consistência e mensurabilidade dos requisitos da funcionalidade.
**Criada**: 2026-12-19
**Funcionalidade**: [Especificação](../spec.md)

**Nota**: Esta checklist personalizada foi gerada pelo comando `/speckit-checklist` com base no contexto da funcionalidade.
**Responsabilidade pela revisão**: Esta checklist é um artefato de revisão da qualidade dos requisitos. Marque um item `[x]` somente quando a pessoa revisora considerar que o critério de qualidade dos requisitos foi satisfeito.
**Significado dos marcadores**: `[x]` significa que o critério foi revisado e satisfeito quanto à qualidade dos requisitos; não significa que a implementação foi concluída.

## Completude dos Requisitos

- [ ] CHK001 Os requisitos especificam quais estados e condições qualificam um texto como seleção reconhecida e compatível? [Completude, Spec §RF-002]
- [ ] CHK002 Os requisitos descrevem como o usuário acessa o painel, as preferências e as ações da bandeja sem depender de uma janela principal aberta? [Completude, Spec §RF-001, RF-009, RF-017]
- [ ] CHK003 O fluxo define se a alternativa OCR é oferecida automaticamente ou escolhida explicitamente pelo usuário, conciliando os cenários de usuário e os casos de aplicativos que não expõem texto? [Ambiguidade, Conflito, Spec §História 1, História 2, Casos Limite]
- [ ] CHK004 Os requisitos cobrem seleções vazias, canceladas ou sem texto suficiente tanto para a seleção convencional quanto para OCR, incluindo a garantia de não envio? [Cobertura, Caso Limite, Spec §RF-004, RF-011, RF-013]
- [ ] CHK005 Os requisitos delimitam os casos de captura OCR relevantes, como seleção fora da tela visível ou em múltiplos monitores, ou declaram esses casos fora do escopo? [Gap, Spec §RF-010]

## Clareza dos Requisitos

- [ ] CHK006 “Botão flutuante junto à seleção” tem critérios claros para posicionamento, duração, reposicionamento e comportamento quando sobrepõe conteúdo ou sai da área visível? [Clareza, Spec §RF-003]
- [ ] CHK007 Os idiomas de destino disponíveis e o comportamento para um idioma não suportado ou inválido estão definidos? [Clareza, Gap, Spec §RF-008]
- [ ] CHK008 O que constitui baixa confiança na detecção do idioma original está definido, assim como o resultado esperado nessa condição? [Clareza, Spec §RF-006, Casos Limite]
- [ ] CHK009 “Aplicativo compatível”, “texto nítido” e “região muito pequena” têm definições suficientemente objetivas para orientar o escopo e a avaliação? [Clareza, Measurabilidade, Spec §RF-002, CS-002, Casos Limite]

## Consistência dos Requisitos

- [ ] CHK010 A associação da cota ao `MachineGuid` do Windows esclarece que a cota persiste após reinstalar o aplicativo, mas pode mudar ao reinstalar ou redefinir o Windows? [Clareza, Consistência, Spec §RF-020, CS-008; Plan §Decisões de Operação e Comportamento]
- [ ] CHK011 O significado de “diariamente” e o horário de renovação estão definidos de forma consistente entre especificação e plano, inclusive para a apresentação do horário ao usuário? [Clareza, Consistência, Spec §RF-021, CS-009; Plan §Decisões de Operação e Comportamento]
- [ ] CHK012 A regra de consumo da cota é consistente quanto a traduções por seleção e OCR e quanto a falhas de validação, reconhecimento ou provedor? [Completude, Consistência, Spec §RF-015, RF-022; Plan §Decisões de Operação e Comportamento]
- [ ] CHK013 O critério de sucesso exige que todos os caminhos de cancelamento impeçam o envio de texto ou imagem e prevê testes automatizados para cada caminho? [Cobertura, Testabilidade, Spec §RF-004, RF-013, CS-003]

## Qualidade dos Critérios de Aceitação

- [ ] CHK014 “Concluídas e exibidas na primeira tentativa” define população, janela de observação e tratamento de falhas externas de modo mensurável? [Measurabilidade, Spec §CS-001]
- [ ] CHK015 O critério de 80% para regiões com texto nítido define como nitidez, legibilidade e amostra de avaliação serão determinados? [Measurabilidade, Spec §CS-002]
- [ ] CHK016 O limite de 3 segundos especifica com precisão o início e o fim da medição e as condições de rede, região e carga usadas para avaliar os 90%? [Measurabilidade, Consistência, Spec §CS-010; Plan §Contexto Técnico]
- [ ] CHK017 Os critérios para compreensão da mensagem de cota esgotada definem como “compreendem a razão” será medido? [Measurabilidade, Spec §CS-006]

## Cobertura de Cenários

- [ ] CHK018 Os requisitos cobrem o fluxo principal de seleção, detecção automática do idioma, tradução ao destino configurado e apresentação do resultado, incluindo mudanças de configuração entre solicitações? [Cobertura, Spec §História 1, RF-006–RF-009, RF-017]
- [ ] CHK019 Os requisitos de exceção definem respostas para OCR sem texto, seleção de região cancelada, indisponibilidade do backend e falha do provedor sem sugerir sucesso? [Cobertura, Fluxo de Exceção, Spec §História 2, RF-013, RF-016, Casos Limite]
- [ ] CHK020 Os requisitos de recuperação esclarecem quando uma tentativa pode ser repetida e como falhas ou solicitações interrompidas afetam a cota e o estado apresentado ao usuário? [Gap, Recuperação, Spec §RF-015, RF-016; Plan §Decisões de Operação e Comportamento]
- [ ] CHK021 O comportamento ao fechar a janela, abrir o painel pela bandeja e encerrar o aplicativo está claramente diferenciado, incluindo a confirmação e a interrupção da observação de seleções? [Clareza, Cobertura, Spec §História 3, RF-001, RF-018]

## Cobertura de Casos Limite

- [ ] CHK022 Os requisitos definem o que ocorre com textos excessivamente longos, conteúdo misto ou vazio, e regiões que ultrapassam os limites capturáveis? [Gap, Caso Limite, Spec §RF-002, RF-010, RF-012]
- [ ] CHK023 Os requisitos esclarecem o comportamento da cota quando o identificador do Windows não pode ser lido, o dispositivo fica offline ou o Windows é reinstalado/redefinido? [Cobertura, Premissa, Spec §RF-014, RF-020, Casos Limite; Plan §Decisões de Operação e Comportamento]

## Requisitos Não Funcionais

- [ ] CHK024 Os requisitos de privacidade cobrem todo o ciclo de vida do texto e da imagem — transmissão, processamento, arquivos temporários, logs, telemetria e armazenamento local — de forma consistente com a promessa de não retenção? [Completude, Consistência, Spec §RF-019, CS-007; Plan §Contexto Técnico, Decisões de Operação e Comportamento]
- [ ] CHK025 Os requisitos definem salvaguardas de confidencialidade para o envio de texto e imagem e esclarecem quais dados de uso podem ser registrados sem conteúdo sensível? [Gap, Segurança, Spec §RF-004, RF-011, RF-019; Plan §Contexto Técnico]
- [ ] CHK026 Há requisitos de acessibilidade para acionar, cancelar e usar os fluxos de seleção, OCR, painel e preferências sem depender exclusivamente do mouse? [Gap, Acessibilidade, Spec §RF-003, RF-009, RF-010]
- [ ] CHK027 O desempenho esperado para OCR está especificado ou sua ausência de meta de latência está explicitamente aceita, distinguindo-o do prazo definido para tradução por seleção? [Gap, Consistência, Spec §CS-010; Plan §Contexto Técnico]

## Dependências e Premissas

- [ ] CHK028 As dependências de internet, backend, tradução e OCR têm requisitos claros para indisponibilidade, limites de serviço e comunicação ao usuário? [Dependência, Gap, Spec §Premissas, RF-016]
- [ ] CHK029 A premissa de que aplicativos compatíveis expõem texto ao Windows e os demais podem recorrer a OCR está delimitada sem prometer suporte universal? [Premissa, Clareza, Spec §Premissas, Casos Limite]
- [ ] CHK030 A cota anônima de 20 traduções por identificador do Windows por dia está definida sem exigir conta e sem conflitar com limites adicionais ou com a semântica de “até 20”? [Clareza, Consistência, Spec §RF-014, RF-015, RF-020–RF-023]

## Notas

- Marque itens `[x]` somente após a revisão confirmar que o critério de qualidade dos requisitos foi satisfeito.
- Deixe itens sem marcação quando ainda precisarem de esclarecimento, correção ou avaliação da pessoa revisora.
- `/speckit-implement` lê o estado dos marcadores como um gate e não deve modificá-los.
- `checklists/requirements.md` tem um ciclo de vida separado, mantido por `/speckit-specify` e `/speckit-clarify`.
- Registre comentários ou achados junto aos itens relevantes.
- Os itens são numerados sequencialmente para facilitar a revisão.
