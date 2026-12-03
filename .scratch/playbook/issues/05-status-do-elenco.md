# 05: Status do elenco editável

**What to build:** O staff mantém o status do elenco atualizado — `disponivel`, `indisponivel` (classificada como `justificada` ou `injustificada`), `lesionado` ou `reformado` — com observação e, na lesão, data prevista de retorno. O jogador vê o próprio status sem edição administrativa e pode informar indisponibilidade com motivo obrigatório no Perfil, aguardando classificação do staff.

**Blocked by:** 04 (Elenco e perfil)

**Status:** ready-for-agent

- [ ] Staff altera o status de qualquer jogador entre os quatro valores canônicos (`disponivel`, `indisponivel`, `lesionado`, `reformado`)
- [ ] Quando `indisponivel`, o staff obrigatoriamente classifica o tipo como `justificada` ou `injustificada`
- [ ] Jogador (`disponivel` ou `indisponivel`) informa indisponibilidade com motivo obrigatório em Meu Perfil, entrando como `indisponivel` aguardando análise do staff; jogadores `lesionado`/`reformado` recebem bloqueio (`409`) e nenhum jogador volta sozinho para `disponivel`
- [ ] Motivo de indisponibilidade é privado ao próprio jogador e ao staff; staff visualiza o motivo e classifica no Elenco
- [ ] Observação livre em qualquer status; data prevista de retorno aceita apenas quando `lesionado` (opcional, ISO válido e não anterior à data atual em `America/Sao_Paulo`), limpa automaticamente ao trocar de status
- [ ] Suspensão é registrada como `indisponivel` (`injustificada`) com observação, sem status próprio
- [ ] Filtros do elenco por unidade, posição (filtro dedicado) e status (incluindo subtipos de indisponibilidade: `justificada`, `injustificada` e `pendente`)
- [ ] Testes de autorização, isolamento por time, fluxo completo de indisponibilidade e validação da data de retorno
