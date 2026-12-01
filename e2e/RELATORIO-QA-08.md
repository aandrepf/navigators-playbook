# Relatório QA-08 — Card 03: onboarding Google e Passkey (WebAuthn)

Data: 2026-11-27. Branch `qa`, integração `18dd910` (backend `21a576d`/`apps/api/src/auth/*`,
migration `0004`; frontend `AuthScreen.tsx`, `Perfil.tsx`, `lib/webauthn.ts`; UX em `17df9b6`).

**Veredito: Approve para o escopo E2E do Card 03.** Nenhum teste ativo vermelho. Os caminhos
com credencial externa do Google continuam como limitação declarada (seção 4).

## 1. Ambiente

- Postgres 17 em Podman, banco `playbook_e2e` zerado pelo `start-api.mjs` antes da execução.
- Portas dedicadas: `E2E_API_PORT=3100`, `E2E_WEB_PORT=5273`. Os dev servers do usuário em
  3000/5173 não foram tocados.
- Projetos: `mobile-chromium` (Pixel 7) e `desktop-chromium` (1280×800).

## 2. Mudanças de infraestrutura E2E (necessárias para o WebAuthn)

| Mudança | Motivo |
| --- | --- |
| Host do web `127.0.0.1` → `localhost` (`constants.mjs`, `vite.config.ts`) | WebAuthn rejeita IP como RP ID; o rpID vem da origem do browser. |
| Cookies da conta regravados para o host do browser (`accounts.ts`, `signIn`) | A API responde em `127.0.0.1`; o browser usa `localhost`. |
| Cookies reaplicados ao host da API nos contextos de API (`accounts.ts`, `newApiContext`) | Os specs de autorização chamam a API direto com a sessão da conta. |

Sem a segunda e a terceira mudanças, 2 testes de sessão e 8 de autorização falhavam por cookie
ausente. A causa era o host, não o produto.

## 3. Testes adicionados (`e2e/specs/auth.spec.ts`)

Onboarding Google (`/login?onboarding=google`), 5 casos × 2 projetos:

| Caso | Verificação |
| --- | --- |
| Tela de dados | `Complete seu cadastro`, `Time atual: Navigators`, `E-mail confirmado: <email>`, nome do Google pré-preenchido, telefone com placeholder `+351 912 345 678`, sem campo de código. |
| Continuar | Pula o código de 6 dígitos e vai a `Como você participa do time?`. |
| Jogador | `POST /auth/google/complete` com `teamCode: 'NAVS-2026'`, `role: 'jogador'`, `positions: ['QB']`; leva à Home. |
| Staff | Conclui como `pendente` e mostra `Cadastro pendente`. |
| Pending expirado | `GET /auth/google/pending` = `401` volta à entrada com `Sua sessão do Google expirou`. |

Passkey (`WebAuthn`), 1 caso × 2 projetos, **sem mock de rede**, com autenticador virtual CDP
(`ctap2`, `internal`, resident key, verificação de usuário):

1. Usuário jogador abre `/perfil`.
2. `Ativar Passkey neste aparelho` → status `Passkey ativada neste aparelho.` e item
   `Passkey neste aparelho`.
3. `Sair da conta` → `/login`, `GET /auth/session` = `401`.
4. `Entrar com Passkey` → `/`, `Próximos Eventos`, `GET /auth/session` = `200` com o mesmo `user.id`.
5. `/perfil` → `Remover` → item some e aparece `Passkey removida.`.

Os asserts de passkey usam `exact: true` no item da lista: o botão `Ativar Passkey neste aparelho`
contém o mesmo texto e casaria duas vezes.

## 4. Resultados

| Verificação | Resultado |
| --- | --- |
| `tsc -p e2e/tsconfig.json --noEmit` | verde |
| `npm test` (api 38/38, web 133/133) | verde |
| `npm run build` | verde |
| Playwright completo, `playbook_e2e` zerado | **156 passed, 0 failed, 30 skipped (`fixme`)** |

Os 30 `fixme` são os mesmos da QA-07 (dependências de cards posteriores). Os 156 verdes são 144 da
QA-07 mais 12 novos (6 casos × 2 projetos).

**Limitações declaradas:**

- O callback real do Google (troca do `code` por perfil) exige credenciais externas. Por isso o
  `pending` e o `complete` são interceptados no onboarding. A tela, o papel e as posições são reais.
  O restante do fluxo OAuth é coberto apenas até o redirect e o erro `access_denied`.
- A suíte roda com `localhost`. Um ambiente que sirva o web em outro hostname precisa de ajuste
  em `constants.mjs`, porque o rpID segue a origem.

## 5. Achados de produto

Nenhum defeito de produto encontrado nesta rodada. Todos os testes ativos de passkey e
onboarding passaram contra a API real (verificação de assinatura, contador e persistência).
