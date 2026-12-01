# Fluxo 1: Cadastro, Autenticação e Escolha de Papel

## 1. Visão geral

Qualquer membro do **time** pode criar uma conta ou entrar no time,
confirmar sua identidade por código de e-mail, Google OAuth ou Passkey
(WebAuthn biométrico) e escolher o papel `jogador` ou `staff`.

- A etapa inicial de boas-vindas (`welcome` — `SnapIn`) disponibiliza três
  métodos de entrada: **`Entrar com o Google`**, **`Entrar com Passkey`** e
  **`Entrar com código por e-mail`**.
- O cadastro manual exibe **`Time: Navigators`** como informação somente leitura
  (no MVP single-team) e o frontend envia automaticamente
  `teamCode: "NAVS-2026"` na verificação, sem exibir um campo editável
  **"Código do time"** na tela.
- No **login com Google**, se o e-mail verificado já pertencer a uma conta do
  time, o provedor Google é vinculado automaticamente à conta existente (sem
  duplicar) e o usuário entra direto na Home (`/`). Se for **primeiro acesso**
  (`?onboarding=google`), a etapa do código de 6 dígitos é pulada, exibindo a
  confirmação de perfil (`Time: Navigators` somente leitura, `E-mail` verificado
  somente leitura, `Nome completo` pré-preenchido do Google e `Telefone
  (opcional)` `+351 912 345 678`) antes de seguir para a escolha de papel e
  posições.
- No **login com Passkey (WebAuthn)**, usuários que ativaram uma Passkey na tela
  de **Perfil** podem autenticar-se diretamente na tela `welcome` com biometria
  ou chave do dispositivo, abrindo a mesma sessão persistente.
- Jogador entra `ativo`, podendo escolher posições de ofensiva e/ou defesa ou
  pular essa etapa (**Pular posições por agora**).
- Posições informadas pelo jogador ficam com estado `pendente` de validação.
- Staff não escolhe subpapel no cadastro e entra `pendente`, aguardando
  definição de um Admin ou Head Coach.
- Admin geral é configurado pelo ambiente/seed; não pode ser autoatribuído.
- O onboarding de escolha de papel e posições é compartilhado entre e-mail e
  Google após a confirmação de identidade.

## 2. Fluxo e etapas (`AuthScreen`)

```text
[1. Boas-vindas (SnapIn)]
   ├─ Entrar com Passkey (WebAuthn biométrico) ─────────────────────────► [Home (/)]
   │    (abre a mesma sessão; erro ou cancelamento exibido na etapa)
   │
   ├─ Entrar com o Google ──────────────────────────┐
   │    (cancelamento/falha: ?login=erro&motivo=... │
   │     volta ao login com role="alert" sem sessão)│
   │                                                ▼
   │                                      [Identidade Google]
   │                                         │            │
   │              (Conta existente vinculada)│            │(1º acesso: ?onboarding=google
   │                                         ▼            │ pula código de 6 dígitos)
   │                                    [Home (/)]        ▼
   │                                         [2B. Confirmar perfil Google]
   │                                            • Time: Navigators (somente leitura)
   │                                            • E-mail verificado (somente leitura)
   │                                            • Nome completo (pré-preenchido Google)
   │                                            • Telefone (opcional, +351 912 345 678)
   │                                                      │
   └─ Entrar com código por e-mail                        │
        │                                                 │
        ▼                                                 │
[2A. Dados & Time (cadastro manual)]                      │
   • Time: Navigators (somente leitura;                   │
     envia teamCode: "NAVS-2026" automaticamente)         │
   • Nome completo + Telefone (opcional) + E-mail         │
   • Ações: [Receber código de 6 dígitos] / link ← Voltar │
        │                                                 │
        ▼                                                 │
[3. Verifique seu e-mail (código 6 dígitos)]              │
   • 6 inputs individuais de 1 dígito cada                │
     (.otp-inputs / .otp-digit-input, tabular-nums)       │
   • Ações: [Continuar] / [Reenviar código (60s)]         │
            / link ← Voltar                               │
        │                                                 │
        └───────────────────┬─────────────────────────────┘
                            ▼
            [4. Como você participa do time? (Papel)]
               • Escolha: [Jogador] ou [Staff]
               • Erro de submissão visível na própria etapa
               • Ação reversa: link ← Voltar (retorna à etapa 3 ou 2B)
                   │                          │
      ┌────────────┘                          └──────────────┐
      ▼                                                      ▼
[5. Suas posições (Jogador)]                   [Staff: sem subpapel]
   • Ofensiva (QB, RB, FB, WR, TE, OL)                       │
   • Defesa (DL, LB, CB, S)                                  ▼
   • Ações:                                    [6. Cadastro pendente]
     - [Criar conta]                              • Aguarda Admin ou Head Coach
     - [Pular posições por agora]                 • Ação: [Ir para a tela inicial]
     - link ← Voltar (retorna à etapa 4)                     │
      │                                                      ▼
      ▼                                        [Home de Staff Pendente]
[Conta ativa + posições                           • Exibe papel "Staff" (sem "()")
 pendentes, se houver]                            • Ações: [Falar com o staff]
                                                           e [Sair da conta]
```

### 2.1. Fluxo Google OAuth (Vínculo de conta, Primeiro acesso e Erro)

1. **Conta já existente (vínculo automático)**:
   - Quando o e-mail verificado pelo Google já está cadastrado no time
     (`Navigators`), a conta existente é vinculada automaticamente ao `googleSub`
     (sem criar duplicata) e o usuário é autenticado diretamente na **Home
     (`/`)** com a mesma sessão persistente do login por e-mail.
2. **Primeiro acesso com Google (`?onboarding=google`)**:
   - Como o Google já verificou a posse do e-mail, o fluxo **pula a etapa 3
     (código de 6 dígitos)** e abre a etapa de **confirmação de perfil**:
     - `Time: Navigators` (somente leitura, com vínculo automático a
       `teamCode: "NAVS-2026"`);
     - `E-mail` verificado pelo Google (somente leitura);
     - `Nome completo` (pré-preenchido com o nome da conta Google, editável);
     - `Telefone (opcional)` com placeholder `+351 912 345 678`.
   - Ao confirmar os dados iniciais, o usuário segue pelo mesmo onboarding
     compartilhado: **`Como você participa do time?`** (`Jogador` ou `Staff`) →
     **`Suas posições`** (para jogador, com opção de pular) ou **`Cadastro
     pendente`** (para staff).
3. **Cancelamento ou falha no provedor (`?login=erro&motivo=...`)**:
   - Se o usuário cancelar o consentimento no Google ou ocorrer falha de
     autenticação/estado OAuth, o retorno para o app exibe alerta acessível
     (`role="alert"`) na tela de login sem abrir sessão.

### 2.2. Fluxo Passkey (WebAuthn)

1. **Login rápido na tela de entrada (`welcome`)**:
   - O botão **`Entrar com Passkey`** aciona a cerimônia WebAuthn
     (`navigator.credentials.get`) do navegador/dispositivo e autentica o
     usuário na mesma sessão do app.
   - Caso o usuário cancele o prompt biométrico ou nenhuma Passkey seja
     reconhecida, a tela `welcome` permanece aberta e exibe feedback acessível
     (`role="alert"`) permitindo tentar novamente ou usar Google / código por
     e-mail.
2. **Ativação e gerenciamento no `Perfil`**:
   - Na tela de **Perfil** (coluna de sessão/segurança), o card **`Acesso rápido
     (Passkey)`** permite registrar uma nova credencial WebAuthn pelo botão
     **`Ativar Passkey neste aparelho`**, além de listar as Passkeys cadastradas
     (nome/aparelho e data) com ação de remoção (`Remover`).

### Retornos de erro na verificação final (`POST /auth/email/verify`)

- **`401` (código de 6 dígitos inválido ou expirado)**: retorna para a etapa
  **3 (`code`)** com mensagem de erro associada ao campo de código, preservando
  o e-mail, o nome e o telefone já preenchidos e o vínculo automático com o time
  (`teamCode: "NAVS-2026"`).
- **`400` / `409` (time indisponível ou falha de vínculo de time)**: retorna
  para a etapa **2 (`email`)** exibindo alerta de erro acessível no card, sem
  exigir campo editável de código do time.
- **Falha de rede ou erro `5xx` ao confirmar papel `Staff` ou `Jogador`**:
  mantém o usuário na etapa atual (**4 (`role`)** ou **5 (`player-positions`)**)
  e exibe `<FieldError role="alert">` visível no card, sem engolir o erro.

## 3. Dados coletados

- **Time (somente leitura)**: exibe `Time: Navigators` (somente leitura no MVP
  single-team). Em conformidade estrita com o `GLOSSARY.md`, nunca utiliza o
  termo proibido *"Equipe"*.
- **Código do time (`teamCode`, automático)**: vinculado ao time selecionado
  (`Navigators` → `teamCode: "NAVS-2026"`) e enviado automaticamente pelo
  frontend no `POST /auth/email/verify`, sem exibir um campo de input editável
  **"Código do time"** ao usuário.
- **Nome completo**: obrigatório no cadastro manual; nome disponível do Google
  pode preencher o campo.
- **Telefone (opcional)**: informado em formato livre (`+351 912 345 678`) para
  futura comunicação por WhatsApp, sem validação nem envio de mensagem no MVP.
- **E-mail**: obrigatório e verificado.
- **Papel**: `jogador` ou `staff`.
- **Posições**: opcionais para `jogador`; proibidas para `staff` no payload de
  cadastro.

## 4. Posições e unidades

Na etapa **5 (`player-positions`)**, o jogador pode selecionar zero, uma ou
múltiplas posições agrupadas por unidade:

- **Ofensiva**: `QB`, `RB`, `FB`, `WR`, `TE`, `OL`.
- **Defesa**: `DL`, `LB`, `CB`, `S`.

Special teams (`K`, `P`, `LS`, `KR/PR`, `Gunner`) não é escolhida no cadastro
inicial e pode ser atribuída posteriormente por staff ativo. Uma posição de
special teams pode coexistir com ofensiva e defesa.

As unidades são derivadas das posições aprovadas. Posições escolhidas pelo
jogador começam com estado `pendente`; posições aprovadas por staff, head coach
ou admin passam a derivar unidades liberadas para conteúdo específico.

O jogador pode acionar **Pular posições por agora**. Nesse caso, a conta entra
`ativa` sem posições cadastradas; o jogador vê um aviso no Perfil e acessa
apenas jogadas de special teams até possuir uma posição aprovada. Da etapa de
posições, o jogador também pode acionar o link **`← Voltar`** (sem caixa/borda
de botão, mantendo área de toque `>= 44px`) para retornar à escolha de papel.

## 5. Staff e administração

Staff não escolhe subpapel no cadastro. Ao selecionar **Staff** na etapa de
papel, o cadastro é submetido sem `staffRole` e entra no estado `pendente` sem
permissões de edição ou leitura protegida.

- **Tela pós-cadastro (`pending`)**: informa que o cadastro como staff aguarda
  definição de um **Admin ou Head Coach** e oferece o botão **Ir para a tela
  inicial**.
- **Home de staff pendente (`PendingStaffHome`)**: exibe que o usuário solicitou
  acesso no papel de **Staff** (sem parênteses vazios `Staff ()` quando não há
  subpapel atribuído; se houver subpapel atribuído, exibe `Staff (Subpapel)`),
  explica que a aprovação cabe a um **Admin ou Head Coach** e disponibiliza as
  ações **Falar com o staff** e **Sair da conta**.
- **Governança**:
  - Admin geral administra toda a aplicação.
  - Head coach administra posições e permissões esportivas do time.
  - Staff ativo revisa solicitações de posições e pode atribuir posições de
    special teams.
  - Admin e head coach podem atribuir qualquer posição e definir os subpapéis
    (`head_coach`, coordenadores de unidade e coordenador de special teams).

## 6. Validação, estados e acessibilidade

1. **Contexto do time e envio automático de `teamCode` (etapa `email`)**:
   - **Time somente leitura**: rótulo `Time:` associado semanticamente ao valor
     `Navigators` (`<output id="team-name" aria-label="Time atual: Navigators">Navigators</output>`
     ou `<input readOnly value="Navigators">`), sem usar `<Field disabled>`
     (evitando opacidade reduzida de controle inativo) e sem usar a palavra
     proibida *"Equipe"*;
   - **Vínculo automático do código do time**: como apenas o time `Navigators`
     está ativo no MVP, a UI não exibe um campo editável `"Código do time"`; o
     frontend envia `teamCode: "NAVS-2026"` automaticamente no payload de
     `POST /auth/email/verify`.
2. **Código de verificação de e-mail (etapa `code`)**:
   - **6 campos individuais por caractere/dígito** (`.otp-inputs` contendo 6
     inputs `.otp-digit-input` de `maxLength={1}`), agrupados semanticamente com
     `role="group"` e `aria-labelledby`, e cada campo rotulado individualmente
     (`aria-label="Dígito 1 de 6 do código de verificação"` .. `"Dígito 6 de 6"`);
   - `inputmode="numeric"`, `pattern="\d"` e `autocomplete="one-time-code"` no
     primeiro campo, com **auto-avanço de foco** ao digitar um número, suporte a
     **`Backspace`** (voltando o foco ao dígito anterior quando vazio), setas
     horizontais e **colar (`paste`)** o código completo de 6 dígitos
     distribuindo os caracteres automaticamente pelos 6 inputs;
   - tipografia `--font-mono` com `font-variant-numeric: tabular-nums`, texto
     centralizado (`text-align: center`), alvo de toque `>= 44×44px` por campo e
     layout responsivo (`grid-template-columns: repeat(6, minmax(0, 1fr))`) sem
     overflow horizontal em `390×844`;
   - código inválido ou expirado (`401`) associa o `<FieldError>` aos inputs via
     `aria-describedby` e não limpa o e-mail nem os dados preenchidos;
   - **reenvio com cooldown de 60 segundos (`1 minuto`)**: ao clicar em
     **Reenviar código**, um novo código é solicitado para o mesmo e-mail, os 6
     campos são limpos, é exibido feedback `role="status"` (`"Novo código enviado para <e-mail>."`)
     e o botão **Reenviar código** fica desabilitado (`disabled`) por **60
     segundos**, exibindo a contagem regressiva dentro do próprio rótulo do
     botão (`"Reenviar código (60s)"` → `"Reenviar código (59s)"` ... →
     `"Reenviar código"`, com `font-variant-numeric: tabular-nums`) até liberar
     um novo reenvio; a ação reversa **`← Voltar`** é apresentada como **link**
     (sem caixa/borda de botão, `Link / Variant=Back`, área de toque `>= 44px`),
     mantendo-se separada e ativa para retornar à etapa `email`.
3. **Escolha de papel (etapa `role`)**:
   - grupo com `role="group"` e `aria-label="Escolha de papel"`;
   - botões **Jogador** e **Staff** com `min-height: 72px`, `aria-pressed` e
     subtítulos descritivos de cada papel (**Jogador**: `"Atleta que pertence ao clube"`;
     **Staff**: `"Coaches, Coordenadores e auxiliares do clube"`);
   - renderiza `<FieldError role="alert">` no topo do card caso a requisição de
     confirmação falhe;
   - inclui obrigatoriamente o **link `← Voltar`** (sem caixa/borda de botão,
     centralizado abaixo do botão primário e com área de toque `>= 44px`) para
     retornar à etapa `code`.
4. **Posições do jogador (etapa `player-positions`)**:
   - seleção múltipla com botões `.position-toggle` agrupados em `Ofensiva` e
     `Defesa` (`role="group"`);
   - alvo de toque mínimo obrigatório de **`44×44px`** (`min-height: 44px`,
     `min-width: 44px`);
   - estado selecionado exposto com `aria-pressed="true"` e diferenciado por
     contraste (`background: var(--primary)`, `color: var(--primary-foreground)`)
     **e** indicador visual não-cromático (prefixo/ícone `✓ ` antes da sigla,
     ex.: `✓ WR`);
   - botões **Criar conta** e **Pular posições por agora**, além do **link
     `← Voltar`** (sem caixa/borda de botão), sempre acessíveis com altura mínima
     de `44px`.
5. **Botões Google e Passkey e estado de carregamento (`loading`)**:
   - rótulos visíveis completos **Entrar com o Google** e **Entrar com Passkey**
     (alinhados ao nome acessível, com `min-height: 44px`);
   - ícones SVG do Google e de Passkey puramente decorativos
     (`aria-hidden="true"`, sem `role="img"` conflitante);
   - durante `loading={true}`, o rótulo textual oculto do botão recebe
     `aria-hidden="true"` para que leitores de tela anunciem apenas o
     `loadingLabel` do `Spinner`.

## 7. Escopo por card

- **Card 02:** cadastro, persistência inicial, estado pendente de posição e
  onboarding compartilhado.
- **Card 03:** integração Google (vínculo automático de conta existente +
  onboarding `?onboarding=google` pulando o código de 6 dígitos) e autenticação
  rápida com Passkey (WebAuthn na entrada e gerenciamento no Perfil).
- **Card 04:** Perfil, solicitação de alteração e dados pessoais.
- **Card 06:** aprovação de staff, subpapéis, fila e governança de posições.
