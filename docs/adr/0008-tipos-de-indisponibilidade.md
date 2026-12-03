# Tipos de indisponibilidade e fluxo de classificação

## Status

Aceito

## Contexto

O controle do elenco precisa distinguir indisponibilidades justificadas das
injustificadas (incluindo suspensões disciplinares) e permitir que o próprio
jogador comunique sua indisponibilidade com um motivo sem abrir edição direta
dos demais status cadastrais. A mesma necessidade de distinção entre ausência
justificada e injustificada também se aplica aos treinos e jogos previstos nos
Cards 13, 15 e 16.

Adicionar novos valores ao enum `roster_status` quebraria a modelagem canônica
de quatro estados (`disponivel`, `indisponivel`, `lesionado`, `reformado`) e
misturaria condição cadastral com julgamento disciplinar ou administrativo.

## Decisão

- Manter os quatro valores canônicos de `roster_status` (`disponivel`,
  `indisponivel`, `lesionado`, `reformado`), sem criar status separado para
  suspensão ou subtipos de indisponibilidade.
- Modelar dois campos complementares na tabela `player`:
  - `unavailability_type` (`'justificada'`, `'injustificada'` ou `NULL` quando
    aguardando análise do staff);
  - `unavailability_reason` (texto livre opcional com o motivo).
- Garantir integridade no banco de dados: quando `roster_status <> 'indisponivel'`,
  tanto `unavailability_type` quanto `unavailability_reason` devem ser `NULL`.
- Fluxo de envio e classificação:
  - O jogador (quando `disponivel` ou `indisponivel`) informa o motivo da
    indisponibilidade pelo perfil, o que define `roster_status = 'indisponivel'`
    e `unavailability_type = NULL` (indisponibilidade pendente de análise).
  - Jogadores `lesionado` ou `reformado` não podem acionar esse fluxo pelo
    perfil (`409 Conflict`), nem um jogador `indisponivel` pode retornar sozinho
    para `disponivel`.
  - A classificação em `justificada` ou `injustificada` (assim como qualquer
    mudança para `disponivel`, `lesionado` ou `reformado`) é exclusiva do staff
    ativo ou admin.
- Privacidade: `unavailability_reason` é dado sensível, exposto apenas para o
  próprio jogador (na sessão) e para o staff ativo (no elenco), nunca para
  outros jogadores.
- Extensão futura: o mesmo princípio de classificação (`justificada` ou
  `injustificada`, com ausência ou falta sem justificativa classificada como
  `injustificada`) será aplicado às recusas e ausências em treinos e jogos nos
  Cards 13, 15 e 16.

## Consequências

- O contrato público (`PublicUser` e `RosterPlayer`) passa a incluir
  `unavailabilityType` e `unavailabilityReason` apenas nos contextos
  autorizados.
- Ao mudar um jogador para `disponivel`, `lesionado` ou `reformado`, o backend
  limpa automaticamente `unavailability_type` e `unavailability_reason`; ao sair
  de `lesionado`, limpa `expected_return_at`.
- Os filtros do elenco suportam tanto o filtro dedicado por `position` quanto
  o recorte por `unavailabilityType` (`justificada`, `injustificada`,
  `pendente`).
