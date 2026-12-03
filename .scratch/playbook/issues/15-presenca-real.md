# 15: Presença real e comparecimento

**What to build:** Depois do treino, o staff registra quem realmente apareceu, separado da resposta dada. Ao longo do tempo, o staff vê a taxa de comparecimento por jogador.

**Blocked by:** 13 (Presença com justificativa)

**Status:** ready-for-agent

- [ ] Staff registra presença real de cada jogador depois do evento
- [ ] Presença real é independente da resposta: quem disse que ia e faltou fica registrado como falta
- [ ] Ausências e faltas registradas em treinos são classificadas pelo staff como `Justificada` ou `Injustificada` (falta ou ausência sem justificativa entra como `Injustificada`, seguindo a ADR-0008)
- [ ] Jogador vê o próprio registro de presença real
- [ ] Staff vê taxa de comparecimento por jogador ao longo dos treinos
- [ ] Registro de presença só é aceito em evento do tipo treino já ocorrido
