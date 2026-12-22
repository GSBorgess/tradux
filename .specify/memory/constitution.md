<!--
Relatorio de Impacto da Sincronizacao:
- Versao: 0.0.0 -> 1.0.0
- Principios modificados: todos os itens do modelo eram placeholders
- Secoes adicionadas: Arquitetura e Organizacao, Seguranca, Validacao e Consistencia,
  Qualidade e Testes, Documentacao e Padroes de Codigo, Fluxo de Desenvolvimento
- Secoes removidas: nenhuma
- Pendencias: TODO(RATIFICATION_DATE): a data original de ratificacao ainda nao foi fornecida
-->

# Constituição do Tradux

## Principios Fundamentais

### I. Arquitetura Modular e Responsabilidades Estritas

O projeto DEVE separar regras de negocio da camada HTTP/UI e do acesso direto ao banco.
Cada dominio ou feature DEVE organizar, quando aplicavel, controllers ou routes, services,
repositories e schemas ou DTOs em limites claros. O codigo DEVE priorizar legibilidade,
previsibilidade e testabilidade, evitando acoplamento forte e abstracoes prematuras.
Esta separacao permite alterar interfaces, persistencia e regras de negocio com impacto
controlado e evita duplicacao de responsabilidades.

### II. Seguranca por Padrao

Todo dado recebido em body, query, params, headers ou variaveis de ambiente DEVE ser
validado e sanitizado na borda da aplicacao. Rotas privadas DEVEM exigir autenticacao valida
e verificar explicitamente a propriedade ou permissao do recurso antes de qualquer leitura
ou mutacao, prevenindo referencia direta insegura a objetos. Segredos NAO PODEM ser
codificados no repositorio. Senhas DEVEM usar hash seguro, bcrypt. Respostas
de erro e logs NAO PODEM incluir stack traces, consultas SQL, tokens ou dados sensiveis.
O projeto DEVE aplicar menor privilégio, rate limiting em rotas criticas e protecao contra
injecao SQL/NoSQL, XSS e outras entradas nao confiaveis.

### III. Validacao, Erros e Consistencia

A aplicacao DEVE falhar rapidamente, validando regras de entrada e variaveis de ambiente
na inicializacao e em cada requisicao. Respostas de erro da API DEVEM usar padrao proprio,
codigos HTTP semanticos e mensagens em portugues claras sem expor detalhes internos. Operacoes criticas
de escrita que envolvam multiplas etapas DEVEM usar transacoes atomicas. Sempre que um
processo puder repetir ou desfazer parcialmente uma operacao, o sistema DEVE preservar
consistencia e garantir efeitos previsiveis.

### IV. Qualidade, Tipagem e Testes

Todo codigo novo DEVE usar tipagem estrita, sem uso injustificado de `any`. Regras de
negocio e fluxos criticos DEVEM possuir testes automatizados, preferencialmente testes
unitarios para services e testes de integracao para endpoints principais. Nenhuma feature
sera considerada concluida enquanto nao passar pela verificacao de tipos, linter e suite
de testes aplicavel.

### V. Documentacao e Padronizacao em Portugues

Todos os arquivos Markdown deste projeto DEVEM ser escritos em portugues. Nomes de
variaveis, funcoes, arquivos e commits DEVEM seguir um padrao consistente e ser claros em
portugues, admitindo termos tecnicos universais somente quando forem necessarios. Commits
DEVEM usar formato semantico, por exemplo `feat:`, `fix:`, `docs:` ou `refactor:`, seguido
por uma descricao objetiva em portugues.

## Restricoes Tecnicas

- Inputs de todas as fontes DEVEM ser tratados como nao confiaveis.
- Validacao na borda da aplicacao DEVE usar um mecanismo de schemas ou tipos, como Zod,
  ou sua equivalencia explicitamente adotada pelo projeto.
- Variaveis de ambiente DEVEM ser validadas antes que a aplicacao aceite trafego.
- Escrita de dados sensiveis DEVE respeitar criptografia ou hash adequado e menor acesso
  necessario ao armazenamento.
- Dependencias externas DEVEM ser adicionadas somente quando reduzirem complexidade real,
  tiverem manutencao adequada e puderem ser substituidas ou atualizadas com baixo custo.

## Fluxo de Desenvolvimento

- Mudancas DEVEM ser pequenas, revisaveis e cobrir toda a superficie diretamente afetada.
- Alteracoes em regras de negocio DEVEM incluir testes que falhem sem a correção.
- Pull requests DEVEM ser verificados contra os principios desta constituicao.
- Antes da entrega, os mantenedores DEVEM executar verificacao de tipos, linter e testes,
  ou registrar explicitamente uma justificativa para excecao temporaria.
- Nao conformidades DEVEM ser corrigidas ou documentadas como desvio aprovado, com
  justificativa, impacto e plano de remediacao.

## Governança

Esta constituicao prevalece sobre praticas e convencoes locais conflitantes. A revisao de
qualquer mudanca relevante deve confirmar conformidade com arquitetura, seguranca,
validacao, qualidade e documentacao.

Emendas exigem proposta escrita, justificativa, registro da migracao quando aplicavel e
atualizacao desta constituicao. Mudancas de principio podem exigir atualizacao de templates,
comandos ou fluxos dependentes.

A versao segue SemVer:

- MAJOR: remocao ou redefinicao incompatível de principios ou governanca.
- MINOR: adicao de principio ou ampliacao material de orientacao.
- PATCH: esclarecimento, correcao textual ou refinamento nao semantico.

Todas as revisoes DEVEM verificar se a mudanca introduz risco, viola limites existentes ou
exige testes, documentacao ou plano de migracao. O consenso dos mantenedores e registrado
por revisao aprovada constitui autorizacao da emenda.

**Versao**: 1.0.0 | **Ratificada**: TODO(RATIFICATION_DATE): data original nao informada
| **Ultima Alteracao**: 2026-12-16
