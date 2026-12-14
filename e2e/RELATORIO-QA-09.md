# Relatório QA-09 — Card 06: administração de staff e migração de fuso (`Europe/Lisbon`)

Data: 2026-12-14. Branch `qa`, integração `ea60c19` (UX `f8b3720`, API `3128701` / `apps/api/src/staff/routes.ts`, Web `90cb5be` / `apps/web/src/screens/Staff.tsx`, `Home.tsx`, `AppShell.tsx`, `lib/formatDate.ts`).

**Veredito: Approve para o Card 06.** Todos os testes unitários, builds, checagens de tipo, 276 testes E2E ativos (`mobile-chromium` e `desktop-chromium`) e a bateria anti-flakiness (`--repeat-each=3`, 246 execuções ativas) passaram sem falhas.

## 1. Ambiente

- Postgres 17 em Podman (`playbook-postgres`), banco `playbook_e2e` zerado pelo `e2e/scripts/start-api.mjs` antes da execução (sem tocar o banco de desenvolvimento `playbook`).
- Portas dedicadas: `E2E_API_PORT=3100`, `E2E_WEB_PORT=5273` (`E2E_DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5432/playbook_e2e"`).
- Projetos Playwright: `mobile-chromium` (`Pixel 7` + checagem explícita `390×844` na navegação e responsividade) e `desktop-chromium` (`1280×800` + `1440×960` na visibilidade de sidebar).

## 2. Mudanças de infraestrutura E2E

| Arquivo | Mudança | Motivo |
| --- | --- | --- |
| `playwright.config.ts` | `timezoneId: 'America/Sao_Paulo'` → `'Europe/Lisbon'` | Alinhar o contexto padrão da suíte ao fuso do time (`TEAM_TIMEZONE`). |
| `e2e/vite.config.ts` | `bypass(req)` no proxy `'/staff'` para `GET` com `Accept: text/html` | Permitir `page.goto('/staff')` e `page.reload()` na SPA sem colidir com `GET /staff` da API. |
| `e2e/support/constants.mjs` | Exporta `ADMIN_EMAIL = 'admin@e2e.playbook.test'` | Semear e autenticar o administrador geral em E2E. |
| `e2e/scripts/start-api.mjs` | Passa `SEED_ADMIN_EMAIL` e `SEED_ADMIN_NAME='Admin E2E'` | Garantir seed do admin geral no boot da API de testes. |
| `e2e/global-setup.ts`, `accounts.ts`, `fixtures.ts` | Autentica/valida `admin` (`isAdmin === true`, `approvalState === 'ativo'`), limpa locks antigos e expõe fixture `admin` | Disponibilizar `admin` somente leitura sem mutar `staffPendente`. |
| `e2e/support/staff-lock.ts` | Locks POSIX entre workers (`withHeadCoachRead`, `withHeadCoachTransferLock`, `withExclusiveSubroleLock`) | Evitar corrida entre workers paralelos nos vínculos exclusivos por time (`head_coach`, `coordenador_ofensivo`, `coordenador_defensivo`). |

## 3. Cobertura adicionada e atualizada

### `e2e/specs/elenco-e-perfil.spec.ts`

- `futureDateInfo` atualizado para `timeZone: 'Europe/Lisbon'`.
- Navegação atualizada para **7 destinos** (`Home`, `Evento`, `Playbook`, `Jogo`, `Staff`, `Elenco`, `Perfil`) com `Staff` acima de `Elenco` no grupo `TIME` (`1440×960`) e no footer mobile (`390×844`), e sidebar colapsada em `/perfil` validando os 7 links.
- Novo caso validando que `staffPendente` e staff `recusado` veem apenas 5 destinos (sem `TIME`, `Staff` ou `Elenco`).

### `e2e/specs/autorizacao.spec.ts`

- `Jogador`: verifica ausência de `Staff` e `Elenco` na navegação e `Acesso restrito` em `/staff`.
- `Staff pendente`: inclui `/staff` nos bloqueios de URL e valida `403` em `GET /staff` e autoaprovação `POST /staff/:ownId/approve`.
- `Head coach`: valida `navLink(page, 'Staff')` visível e protege leitura de `/staff/pending` com `withHeadCoachRead`.
- Matriz completa das **7 rotas `/staff`** (`GET /staff`, `GET /staff/pending`, `POST /approve`, `POST /reject`, `PUT /subroles`, `POST /transfer-head-coach`, `POST /revoke`): `401` anônimo; `403` para jogador, pendente (incl. autoaprovação/autorecusa) e recusado; `200` apenas em `GET /staff` (e `GET /roster`) e `403` nas demais 6 para staff ativo sem subpapel e coordenador (`OC + ST`); `200` para `headCoach` e `admin` + proteções `403` (autoaprovação de admin, autorrevogação e revogação de admin).

### `e2e/specs/administracao-staff.spec.ts` (12 casos × 2 projetos = 24 execuções)

| Grupo | Casos cobertos (`mobile-chromium` e `desktop-chromium`) |
| --- | --- |
| Navegação e rotas diretas | Ordem dos 7 destinos (`Staff` acima de `Elenco` em `TIME`), reload direto em `/staff` retornando HTML da SPA (sem JSON bruto), bloqueio para jogador (`Acesso restrito`) e pendente/recusado (`Acesso bloqueado`). |
| Aprovação e recusa | Aprovação ponta a ponta (403 prévio, alerta dinâmico na Home com contagem real de `/staff/pending`, aprovação em `/staff`, liberação de `/roster` e `PATCH /roster/:id/status` na mesma sessão); Recusa Opção A (`<Dialog>` Cancelar/Confirmar, `403`, tela *"Solicitação de staff recusada"* sem auto-conversão, persistência após reload). |
| Subpapéis, transferência e revogação | Subpapéis exclusivos (`Coordenador Ofensivo` / `Defensivo`), conflito `409` com `<Alert role="alert">` e `aria-invalid="true"`, acúmulo simultâneo de `Coordenador de Special Teams` por múltiplos membros; transferência direta de `Head Coach` (antigo HC vai para somente leitura, novo HC assume fila/edição, restauração com `admin` no `finally`); revogação de staff com `<Dialog>` devolvendo conta a `jogador` `Disponível` em `/elenco` e liberando o subpapel exclusivo. |
| Somente leitura e Admin | Staff ativo/coordenador vê `/staff` em modo somente leitura sem chamar `GET /staff/pending`; `admin` semeado vê proteção `Sua conta • Administrador geral`, aprova candidato e ativa `Special Teams` pela UI, e acessa `/elenco`. |
| Fuso, teclado, Light/Dark e responsividade | Timestamp em `Europe/Lisbon` mesmo com browser em `America/New_York` e zero `America/Sao_Paulo` na UI; operação por teclado (`Tab`, `Enter`, `ArrowDown`, `Home`, `Space`, `Escape` restaurando foco no trigger do `<Select>` e no botão que abriu o `<Dialog>`); alvos `>= 44×44px` e `scrollWidth <= clientWidth` em `390×844` e `1280×800` nos modos Light e Dark. |

## 4. Resultados das verificações

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Testes unitários/integração | `npm test` | **Verde** (API `69/69` em 7 arquivos; Web `245/245` em 38 arquivos) |
| Build produção | `npm run build` | **Verde** (`api` + `web` compilados sem erros) |
| Lint | `npm run lint` | **Verde** (`0` erros, 7 warnings pré-existentes) |
| Typecheck E2E | `npx tsc -p e2e/tsconfig.json --noEmit` | **Verde** (`0` erros) |
| Suíte Playwright completa | `E2E_DATABASE_URL=... E2E_API_PORT=3100 E2E_WEB_PORT=5273 npx playwright test` | **276 passed, 0 failed, 30 skipped (`fixme`)** |
| Estabilidade (`--repeat-each=3`) | `... npx playwright test e2e/specs/administracao-staff.spec.ts e2e/specs/autorizacao.spec.ts --repeat-each=3` | **246 passed, 0 failed, 12 skipped (`fixme`)** (0 flakiness) |

Os 30 `fixme` preservados pertencem às frentes futuras de consulta/edição de jogadas do playbook, eventos/justificativas e game plan (não fazem parte do Card 06).

## 5. Achados e observações de produto

Nenhum defeito bloqueante (`S0 = 0`, `S1 = 0`) foi encontrado no Card 06. Registo duas observações não bloqueantes para backlog de melhoria contínua:

1. **Proxy dev de `/staff` em `apps/web/vite.config.ts`**: o proxy de desenvolvimento da app (`apps/web/vite.config.ts:18`) ainda não possui o `bypass` para `Accept: text/html` adicionado em `e2e/vite.config.ts`; em `npm run dev` local, um F5 direto na URL `/staff` ainda encaminha para a API (em produção/preview e na suíte E2E funciona normalmente).
2. **Foco após mutação assíncrona em `Switch`/`Select` (`apps/web/src/screens/Staff.tsx:740,755`)**: enquanto o `PUT /staff/:id/subroles` está em andamento, `disabled={isRowBusy}` desabilita o controle focado, fazendo o navegador mover o foco para `document.body`. Os fluxos continuam operáveis por teclado e `<Select>`/`<Dialog>` restauram o foco ao cancelar com `Escape`; como melhoria ergonômica futura, considerar `aria-disabled` com trava no handler ou restauração explícita de foco após a resposta.
