-- Card 03: login com Google (onboarding + vínculo de conta) e autenticação
-- com Passkey (WebAuthn). Migração idempotente e compatível: não quebra
-- usuários nem sessões já existentes.

-- Identidade Google do usuário, única por time (um mesmo Google só vincula a
-- uma conta por time).
ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS google_id text;

CREATE UNIQUE INDEX IF NOT EXISTS user_google_id_unique_per_team
  ON "user" (team_id, google_id) WHERE google_id IS NOT NULL;

-- Primeiro acesso via Google antes de o usuário escolher papel/posições.
-- Guarda apenas o hash do token que fica no cookie (nunca o token em claro).
CREATE TABLE IF NOT EXISTS google_onboarding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES team(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  email text NOT NULL,
  name text,
  google_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

-- Credenciais Passkey/WebAuthn do usuário.
CREATE TABLE IF NOT EXISTS passkey_credential (
  id text PRIMARY KEY,
  team_id uuid NOT NULL REFERENCES team(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  transports text[] NOT NULL DEFAULT '{}',
  device_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

CREATE INDEX IF NOT EXISTS passkey_credential_user_idx ON passkey_credential (user_id);

-- Challenges WebAuthn (registro e login), de uso único.
CREATE TABLE IF NOT EXISTS webauthn_challenge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES team(id) ON DELETE CASCADE,
  user_id uuid REFERENCES "user"(id) ON DELETE CASCADE,
  challenge text NOT NULL UNIQUE,
  purpose text NOT NULL CHECK (purpose IN ('register', 'login')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
