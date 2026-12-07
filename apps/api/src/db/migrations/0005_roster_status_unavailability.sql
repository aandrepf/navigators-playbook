-- Evolução do status do elenco para tipos e motivo de indisponibilidade (card 05, ADR-0008).
-- Mantém os quatro valores canônicos de `roster_status` e garante que
-- `unavailability_type` e `unavailability_reason` só existem quando `indisponivel`.
ALTER TABLE player
  ADD COLUMN IF NOT EXISTS unavailability_type text
    CHECK (unavailability_type IN ('justificada', 'injustificada')),
  ADD COLUMN IF NOT EXISTS unavailability_reason text;

ALTER TABLE player
  DROP CONSTRAINT IF EXISTS player_unavailability_only_when_indisponivel;

ALTER TABLE player
  ADD CONSTRAINT player_unavailability_only_when_indisponivel
  CHECK (
    roster_status = 'indisponivel'
    OR (unavailability_type IS NULL AND unavailability_reason IS NULL)
  );
