# Playbook do Time — Contrato da API

Esta pasta é a superfície combinada entre o backend (`apps/api`) e o frontend
(`apps/web`). O backend é dono do contrato: qualquer endpoint novo nasce aqui
como primeiro entregável, para o frontend desenvolver em paralelo.

- [`openapi.yaml`](./openapi.yaml) — especificação OpenAPI 3.1, autoritativa.
- Este arquivo — narrativa curta do que a fundação entrega.

## O que esta fatia entrega

A fundação atravessa banco, autenticação, sessão, autorização, cadastro com
papel e posições e deploy. O resto (elenco, playbook, eventos, push) chega nas
próximas fatias.

### Autenticação e cadastro

- **Código de uso único por e-mail** (`POST /auth/email/request` +
  `POST /auth/email/verify`), sem senha. O código é gravado só como hash, tem
  TTL curto, uso único e intervalo anti-abuso de reenvio.
- **Login com Google** (`GET /auth/google` + `GET /auth/google/callback` +
  `GET /auth/google/pending` + `POST /auth/google/complete`), OAuth com
  `openid email profile`. No primeiro acesso, o callback não cria o usuário:
  grava um onboarding (TTL 15 min) em cookie `httpOnly` e aponta o frontend
  para `/login?onboarding=google`; `pending` pré-preenche o formulário e
  `complete` valida o time e cria o usuário com papel/posições. Se a conta já
  existe (por `google_id` ou e-mail), o callback vincula o `google_id` sem
  criar duplicata e preserva papel, subpapéis, posições e estado de aprovação.
- **Passkey / WebAuthn** (`GET /auth/passkey`, `POST /auth/passkey/register/options`,
  `POST /auth/passkey/register/verify`, `DELETE /auth/passkey/{id}`,
  `POST /auth/passkey/login/options`, `POST /auth/passkey/login/verify`),
  com `@simplewebauthn/server` como implementação padrão (seam `PasskeyVerifier`
  injetável) e `rpID`/origem derivados do `Origin` ou do `FRONTEND_URL`.
- **Cadastro com papel e posições** (card 02): o mesmo onboarding serve e-mail,
  Google e Passkey. `jogador` escolhe posições opcionais de ofensiva/defesa (ou
  pula) e entra `ativo`; cada posição informada nasce `pendente`. `staff` não
  escolhe subpapel e entra `pendente`. Telefone é opcional e só é armazenado.
- **Sessão por cookie** `httpOnly`, `secure`, `sameSite=lax`, com expiração
  deslizante. O cookie guarda um token opaco; o servidor mantém a sessão no
  banco (nada de JWT no cliente). A sessão (`PublicUser`) devolve papel,
  subpapéis, posições com estado de validação, unidades derivadas, permissão
  `admin` e, para `jogador`, o estado no elenco (`rosterStatus`, `rosterNote`,
  `expectedReturnAt`, `unavailabilityType`, `unavailabilityReason`; todos `null`
  para `staff`).

### Elenco e perfil do jogador (cards 04 e 05)

- **`GET /roster`** (exige `staff` ativo ou `admin`): lista os jogadores do
  elenco (`RosterPlayer[]`) com `id`, `userId`, `name`, `email`,
  `rosterStatus`, `note`, `expectedReturnAt`, `unavailabilityType`,
  `unavailabilityReason`, `positions` ordenadas por unidade/posição e `units`
  derivadas das posições aprovadas. Aceita filtros combináveis por `?search=`
  (nome, e-mail ou código de posição, case-insensitive), `?unit=` (`ofensiva`,
  `defesa`, `special_teams`), `?position=` (código válido de `POSITION_CATALOG`),
  `?status=` (`disponivel`, `indisponivel`, `lesionado`, `reformado`) e
  `?unavailabilityType=` (`justificada`, `injustificada`, `pendente`). Nunca
  expõe segredos ou justificativas de eventos.
- **`PATCH /roster/{playerId}/status`** (exige `staff` ativo ou `admin`):
  atualiza `rosterStatus`, `note`, `expectedReturnAt` (somente quando
  `lesionado`, validando formato ISO em UTC e data não anterior ao dia atual em
  `Europe/Lisbon`; timestamps são armazenados e retornados em UTC ISO 8601), `unavailabilityType` (obrigatório quando `indisponivel`:
  `justificada` ou `injustificada`) e `unavailabilityReason` (quando omitido em
  `indisponivel`, preserva o motivo informado pelo jogador; limpo
  automaticamente nos demais status). Aceita opcionalmente
  `expectedUnavailabilityReason` para trava otimista sob transação (`FOR UPDATE`):
  se o jogador tiver editado o motivo enquanto o staff revisava, responde `409`
  sem alterar o registro. Devolve `{ player: RosterPlayer }`.
- **`PUT /me/positions`** (exclusivo para `jogador` autenticado): atualiza as
  posições de `ofensiva`/`defesa` do jogador em transação. Exige ao menos uma
  posição válida sem duplicatas e rejeita `special_teams` (atribuído pelo
  staff). Preserva o `approvalState` de posições já existentes (`aprovada`
  permanece `aprovada`), insere novas como `pendente`, nunca remove posições de
  `special_teams` já atribuídas e devolve `{ user: PublicUser }` atualizado.
- **`PUT /me/unavailability`** (exclusivo para `jogador` autenticado): permite
  ao jogador (`disponivel` ou `indisponivel` ainda `Aguardando análise`, com
  `unavailabilityType === null`) informar ou atualizar o motivo obrigatório
  (máx. 500 chars) de indisponibilidade pelo perfil sob trava transacional
  (`FOR UPDATE`), definindo `rosterStatus = indisponivel`,
  `unavailabilityType = null` e `unavailabilityReason`. Retorna `409` se o
  jogador estiver `lesionado`, `reformado` ou com indisponibilidade já
  classificada pelo staff (`justificada`/`injustificada`). Devolve
  `{ user: PublicUser }`.

### Administração de staff (card 06)

- **`GET /staff`** (exige `staff` ativo ou `admin`): lista os membros ativos do
  staff (`StaffMember[]` com `id`, `email`, `name`, `isAdmin`, `subRoles` e
  `createdAt`) do time ativo, ordenados com `head_coach` primeiro e depois por
  `LOWER(COALESCE(NULLIF(TRIM(name), ''), email)) ASC, email ASC`.
- **`GET /staff/pending`** (exige `admin` ou `head_coach` ativo): lista os
  cadastros de staff em `approval_state = 'pendente'`.
- **`POST /staff/{userId}/approve`** (exige `admin` ou `head_coach` ativo):
  aprova um cadastro de staff pendente em transação (`FOR UPDATE`) e devolve
  `{ member: StaffMember }`. Bloqueia autoaprovação (`403`, inclusive para
  `isAdmin`).
- **`POST /staff/{userId}/reject`** (exige `admin` ou `head_coach` ativo):
  recusa um cadastro de staff pendente (`approval_state = 'recusado'`), limpa
  eventual `staff_role` e devolve `{ user: PublicUser }`. Bloqueia autorecusa e
  recusa de `isAdmin` (`403`).
- **`PUT /staff/{userId}/subroles`** (exige `admin` ou `head_coach` ativo):
  substitui atomicamente os subpapéis de um membro ativo do staff e devolve
  `{ member: StaffMember }`. Aceita no máximo 1 subpapel exclusivo (`head_coach`,
  `coordenador_ofensivo`, `coordenador_defensivo`) por membro (`400`) e garante
  unicidade desses subpapéis no time (`409`, reforçado pelo índice parcial
  `staff_role_single_primary_per_user`). `coordenador_special_teams` é aditivo
  e pode ser acumulado livremente por qualquer membro do staff.
- **`POST /staff/{userId}/transfer-head-coach`** (exige `admin` ou
  `head_coach` ativo): transfere atomicamente o cargo de `head_coach` para
  outro membro ativo do staff, preservando eventual `coordenador_special_teams`
  em ambos e liberando eventual subpapel exclusivo anterior do novo titular.
  Devolve `{ headCoach: StaffMember, previousHeadCoach: StaffMember | null }`.
- **`POST /staff/{userId}/revoke`** (exige `admin` ou `head_coach` ativo):
  remove os subpapéis em `staff_role`, devolve o membro a `jogador` `ativo` e
  garante o vínculo `disponivel` em `player`, preservando conta, sessões,
  e-mail, telefone, `google_id` e passkeys. Bloqueia auto-revogação (`403`),
  revogação de `isAdmin` (`403`) e revogação do único `head_coach` ativo
  (`409`). Devolve `{ user: PublicUser }`.

### Autorização (sempre no servidor)

- `jogador` entra direto como `ativo`; sem posição `aprovada`, vê apenas o
  próprio estado e não tem unidade liberada.
- Quem se declara `staff` entra `pendente` até um admin ou `head_coach` aprovar
  (ADR-0005/0007); enquanto pendente, lê `GET /auth/session` e **nada mais**;
  quando recusado (`recusado`), mantém o bloqueio de acesso de staff mesmo em
  novos logins.
- `admin` é uma permissão geral configurada pelo seed/ambiente, nunca
  auto-cadastrada; pode coexistir com o vínculo de staff.
- `GET /staff` exige `admin` ou `staff` ativo; `GET /staff/pending` e todas as
  mutações de administração de staff exigem `admin` ou `head_coach` ativo.

## Modelo de dados (migrações versionadas)

`apps/api/src/db/migrations/`, aplicadas em ordem por um runner próprio com
tabela `schema_migrations`. Toda tabela carrega `team_id` para suportar
multi-time no futuro (fase 3).

| Tabela | Papel |
| --- | --- |
| `team` | O time, com o `code` usado no cadastro e a coluna `enabled` (apenas o habilitado aceita cadastro). |
| `user` | Identidade, e-mail verificado, telefone opcional, `google_id` (vínculo OAuth, único por time), papel (`jogador`/`staff`), permissão `is_admin` e estado de aprovação. |
| `player` | Vínculo do jogador com o elenco (status do elenco, observação, retorno, tipo e motivo de indisponibilidade). |
| `player_position` | Posições do jogador (mais de uma), cada uma ligada a uma unidade e a um estado de validação (`pendente`/`aprovada`). |
| `staff_role` | Subpapéis do staff (no máximo um subpapel exclusivo por membro e por time via `staff_role_single_primary_per_user`; `coordenador_special_teams` aditivo). |
| `session` | Sessões por cookie (token com hash, expiração deslizante). |
| `email_code` | Códigos de acesso por e-mail (hash, TTL, uso único). |
| `google_onboarding` | Primeiro acesso via Google antes de escolher papel/posições (hash do token, TTL 15 min). |
| `passkey_credential` | Credenciais Passkey/WebAuthn do usuário (chave pública, contador, transports). |
| `webauthn_challenge` | Challenges WebAuthn de registro/login, de uso único. |

O catálogo autoritativo de posições vive no backend (`src/domain.ts`) e é
espelhado pelo frontend: ofensiva `QB RB FB WR TE OL`, defesa `DL LB CB S` e
special teams `K P LS KR/PR Gunner`. Unidades derivam das posições `aprovada`;
special teams coexiste com ofensiva/defesa.

### Times do SnapIn (seed)

O seed (`src/db/seed.ts`) semeia sete times de forma idempotente e **não
destrutiva**: insere os times que faltam e sincroniza apenas a habilitação dos
que já existem no catálogo. Nomes, registros e vínculos já existentes são
preservados — inclusive times legados fora do catálogo (como o antigo
`NAVIGATORS`), que são mantidos no banco mas desabilitados. O MVP continua
atendendo **um time por vez**: apenas o time habilitado aceita cadastro e serve
a sessão.

| Nome | Código | Cadastro |
| --- | --- | --- |
| Navigators | `NAVS-2026` | habilitado |
| Devils | `DEVILS-2026` | indisponível |
| Bulldogs | `BLDS-2026` | indisponível |
| Renegades | `RNGD-2026` | indisponível |
| Warriors | `WARS-2026` | indisponível |
| Mutts | `MUTTS-2026` | indisponível |
| Crusaders | `CRSD-2026` | indisponível |

No cadastro, um código que existe no banco mas está desabilitado — do catálogo
ou legado preservado (como o antigo `NAVIGATORS`) — responde `409`
(indisponível), e um código inexistente responde `400` (inválido). O código de
e-mail é sempre emitido contra o time habilitado, preservando o fluxo de time
único.

## Testes

Vitest chamando a API por `app.inject` contra um **Postgres efêmero** (PGlite,
Postgres real em WASM, criado por suíte):

- `test/auth.test.ts` — ciclo do código de e-mail (solicitar, código inválido,
  verificar, sessão por cookie, logout), jogador com posições e com skip,
  posição inválida/duplicada, staff com posições rejeitado e código de time
  inválido; onboarding Google (primeiro acesso sem criar usuário, pending,
  complete, vínculo de conta existente por e-mail e head coach semeado,
  cancelamento/falhas sem sessão) e Passkey (registro, listagem, login,
  remoção e passkey desconhecida).
- `test/authorization.test.ts` — matriz por papel e matriz completa nas 7 rotas
  de administração de staff (anônimo, jogador, staff pendente/recusado/ativo,
  coordenadores, head coach e admin), além da derivação de unidades apenas de
  posições aprovadas.
- `test/staff.test.ts` — administração completa de staff: listagem `GET /staff`,
  aprovação (bloqueio de autoaprovação inclusive para `isAdmin` e liberação
  imediata na mesma sessão), recusa (bloqueio e persistência em novo login),
  atribuição/exclusividade de subpapéis e acúmulo de `coordenador_special_teams`,
  transferência atômica de `head_coach` e revogação devolvendo a `jogador` ativo.
- `test/roster.test.ts` — elenco e perfil do jogador: autorização e filtros de
  `GET /roster` (`search`, `unit`, `position`, `status`, `unavailabilityType`,
  valores inválidos), edição de status em `PATCH /roster/:playerId/status`
  (regras por status, data prevista de retorno em `Europe/Lisbon` incluindo
  fronteira WET/WEST, isolamento por time e limpeza de campos), fluxo de
  indisponibilidade em `PUT /me/unavailability` (validação, `409` para
  lesionado/reformado, status pendente até classificação do staff), atualização
  de posições em `PUT /me/positions` e campos de elenco em `GET /auth/session`.
- `test/seed.test.ts` — seed idempotente e não destrutivo: preserva times e
  head coaches legados, não renomeia times existentes, semeia o admin geral no
  arranque (head coach + admin juntos) e mantém `NAVS-2026` como único time
  habilitado do catálogo.

## Variáveis de ambiente

Documentadas em `apps/api/.env.example` (sem segredos). Em produção, o Railway
injeta `DATABASE_URL` ao anexar o Postgres; o resto é definido no painel do
serviço. O `apps/api/railway.json` assume o **root directory do serviço =
`apps/api`** (build `npm run build`, start `npm run start`, healthcheck
`/health`). `SEED_HEAD_COACH_EMAIL`/`SEED_HEAD_COACH_NAME` e
`SEED_ADMIN_EMAIL`/`SEED_ADMIN_NAME` semeiam o head coach inicial e o admin
geral no arranque do servidor (idempotente), sem depender de um `db:seed`
manual.

Para desenvolvimento local, o Postgres pode ser executado com Podman ou Docker
usando [`docs/operations/CONTAINERS.md`](../operations/CONTAINERS.md). A
configuração é compatível com `podman compose` e `docker compose`.

## Comandos

```bash
npm run dev:api          # servidor com recarga (tsx watch)
npm run db:migrate       # aplica migrações (via DATABASE_URL)
npm run db:seed          # semeia os sete times + primeiro head coach + admin geral
npm test                 # testes de todos os workspaces (raiz)
```
