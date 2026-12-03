# 13: Presença com justificativa

**What to build:** O jogador responde "vou" ou "não vou" a um treino; recusar exige justificativa. O staff vê de uma vez confirmados, ausentes com justificativa e sem resposta, e o jogador nunca vê a justificativa dos outros.

**Blocked by:** 12 (Evento de treino)

**Status:** ready-for-agent

- [ ] Jogador confirma presença e pode mudar a resposta antes do prazo
- [ ] Recusa exige justificativa, escolhida de uma lista e complementada por texto livre opcional
- [ ] Resposta sem justificativa na recusa é recusada com mensagem clara
- [ ] Staff vê o consolidado em três grupos: confirmados, ausentes com justificativa, sem resposta
- [ ] Staff vê a justificativa completa; outros jogadores veem apenas "ausente"
- [ ] Staff classifica recusas/ausências em treinos como `Justificada` ou `Injustificada` (ausência sem justificativa entra como `Injustificada`, seguindo a ADR-0008)
- [ ] Testes de autorização e de privacidade da justificativa
