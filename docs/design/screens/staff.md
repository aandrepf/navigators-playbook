# Tela 7: Staff — Administração de Staff (`docs/design/screens/staff.md`)

## 1. Objetivo

Concentrar na rota **`/staff`** (grupo **`TIME`**, posicionada **acima** de **Elenco**) toda a administração do **staff** do time: permitir que **Head Coach** e **Admin** aprovem ou recusem cadastros de staff **pendentes** (com data da solicitação em **`Europe/Lisbon`**), atribuam ou removam **subpapéis** exclusivos (`Coordenador Ofensivo`, `Coordenador Defensivo`), ativem ou desativem o subpapel acumulável de **coordenador de special teams** via switch acessível, transfiram diretamente a titularidade de **Head Coach** e revoguem o papel de staff devolvendo a conta a **jogador** sem apagá-la. Para membros do staff ativos sem subpapel de Head Coach nem permissão de Admin, a tela exibe apenas a lista de **Membros do Staff Ativos** em modo somente leitura.

Histórias do spec e ADRs atendidos: `7`, `8`, `9`, `10`, `71`, `75`, `76`, `ADR-0005`, `ADR-0007`, issue `.scratch/playbook/issues/06-administracao-de-staff.md`.

> **Regra de navegação (`AppShell`)**:
> - Para **staff aprovado (`ativo`)** e **admin**: o grupo **`TIME`** exibe **`Staff`** (`/staff`, ícone Lucide `shield-check`) **acima** de **`Elenco`** (`/elenco`, ícone Lucide `users`), totalizando **7 destinos** na sidebar desktop e **7 abas** somente ícone no footer mobile (`50×44px` cada, `0` overflow horizontal).
> - Para **jogador**, **staff pendente** e **staff recusado**: o grupo **`TIME`** não existe no DOM (5 destinos apenas: `Home`, `Evento`, `Playbook`, `Jogo`, `Perfil` — sem `Staff` e sem `Elenco`).

---

## 2. Hierarquia Visual e Layout Pixel-Perfect

Fonte tipográfica estrita: **`Oxygen`** (`Regular 400` e `Bold 700`). Numerais de data, hora e contadores usam `font-variant-numeric: tabular-nums`. Fuso horário obrigatório: **`Europe/Lisbon`**.

### Desktop (`>= 1024px`, referência `1440×960` / `1440×1080`)
- **Shell**: `Nav/SidebarStaff` (`1094:6463`, `220×960`, fundo `#F5F7F9`, padding `28px 18px`, `gap: 24px`, sombra `2px 0 8px rgba(15, 23, 42, 0.07)`), com grupo `TIME` contendo `NavItem: Staff` (`184×44px`, pílula `#0F2D52` + ícone `shield-check` `20×20` traço `1.5px`) acima de `NavItem: Elenco`.
- **`ContentArea`**: largura `1220px` (área útil **`1124px`**), canvas `#EEF1F4`, padding `40px 48px`, `gap: 24px`, `clipsContent: false`.
  1. **Cabeçalho (`TitleRow`)**: título `"Staff"` (`Oxygen Bold 32px`, `ls: -2%`, `#111827`, `text-wrap: balance`) à esquerda + pílulas de contagem tabular à direita:
     - Head Coach / Admin: `"N pendentes"` (`#FEF3C7` / `#92400E` quando `> 0`; `#F3F4F6` / `#4B5563` quando `0`) e `"M ativos"` (`#E0ECFF` / `#0F2D52`).
     - Staff não-HC (somente leitura): apenas `"M ativos"`.
  2. **Alerta de Erro / Conflito `409` ou Aviso Read-Only (condicional)**: instância full-width (`1124px`) de `Alert` (`1053:900`) — `Variant=Error` (`1053:883`) em conflito de subpapel exclusivo, ou `Variant=Info` (`1053:865`) no modo somente leitura.
  3. **Seção 1 — `Cadastros de Staff Pendentes` (exclusiva Head Coach / Admin)**:
     - Subtítulo `"Cadastros de Staff Pendentes"` (`Oxygen Bold 18px`, `#111827`).
     - Lista vertical (`gap: 10px`) de `Card/PendingStaffRow` (`1094:7329` — `Layout=Desktop` `1094:7187`, `1124px`, `pad: 16px 24px`, `r: 13px`, `#FFFFFF`, `1px #E5E7EB`, sombra `0 2px 4px rgba(15, 23, 42, 0.06)`):
       - Esquerda: `Avatar` `36×36` (`#E0ECFF` / `#0F2D52`), nome (`Oxygen Bold 15px #111827`), pílula `"Pendente"` (`#FEF3C7` / `#92400E` + Lucide `clock` `13×13`), e-mail verificado (`Oxygen Regular 13px #065F46`, `"<email> • ✓ E-mail verificado"`), data da solicitação em **`Europe/Lisbon`** (`"Solicitado em DD/MM/AAAA às HH:mm (Europe/Lisbon)"`, `Oxygen Regular 12px #6B7280`). **Sem** menção a subpapel solicitado no cadastro (OQ-07).
       - Direita: botões `min-height: 44px`, `gap: 10px`: **`Recusar`** (`Button Secondary` contorno destrutivo `#FFFFFF`, borda `1px #FECACA`, texto `#B91C1C`) e **`Aprovar`** (`Button Primary` `#0F2D52`, texto `#FFFFFF`).
  4. **Seção 2 — `Membros do Staff Ativos` (todos os membros de staff ativos)**:
     - Subtítulo `"Membros do Staff Ativos"` (`Oxygen Bold 18px`, `#111827`).
     - Lista vertical (`gap: 12px`) de `Card/StaffMemberRow` (`1094:7455`):
       - **Modo `Editable` (Head Coach / Admin)** (`1094:7333`, `1124px`, `pad: 16px 24px`, `r: 13px`, `gap: 14px`):
         - *Banda superior*: `Avatar` `36×36`, nome (`Oxygen Bold 15px`) + e-mail (`Oxygen Regular 13px #6B7280`) à esquerda; `BadgesRow` (`HORIZONTAL`, `wrap`, `gap: 8px`, `clipsContent: false`) com instâncias de `Badge/StaffRole` (`1094:5706`) à direita (`Head Coach`, `Coordenador Ofensivo`, `Coordenador Defensivo`, `Special Teams`, `Admin`).
         - *Divisor*: `1px solid #EEF1F4`.
         - *Banda de controles*:
           - **`Subpapel exclusivo`**: `Input/Dropdown` (`54:667`, `240×44px`), opções `Nenhum`, `Coordenador Ofensivo`, `Coordenador Defensivo`. Quando o membro já ocupa `Head Coach`, exibe `State=Disabled` (`54:659`, `#E7EAEE`, `"Head Coach (fixo)"`, `opacity: 1`).
           - **`Coordenador de Special Teams`**: `Control/Switch` (`1094:5585`, hit area **`48×44px`**, trilho `44×24px`) + rótulo `"Coordenador de Special Teams"` e subtexto `"Acumulável com outro subpapel"`.
           - **Ações administrativas** (`gap: 10px`, `h=44px`): **`Transferir Head Coach`** (`Button Secondary`) e **`Revogar staff`** (`Button Secondary` contorno destrutivo `#FECACA` / `#B91C1C`). Para o próprio usuário logado, contas `Admin` e o único `Head Coach`, esses botões ficam **ocultos/desabilitados** e substituídos pela nota `"Único Head Coach / Admin — transfira antes"`.
       - **Modo `ReadOnly` (Staff ativo não-HC)** (`1094:7376`, `1124px`): apenas a banda superior (identidade + badges), sem divisor e sem controles de edição.

### Mobile (`320px–767px`, referência `390×844` / hug)
- **TopBar**: `MobileTopbar` (`390×56px`, `#F5F7F9`, marca `Navigators` + `Avatar` `32×32`).
- **`ContentArea`**: largura `390px` (área útil **`354px`**), padding `16px 18px 20px`, `gap: 16px`, `clipsContent: false`.
  - Cabeçalho empilhado/wrap (`"Staff"` `Oxygen Bold 28px` + pílulas de contagem).
  - `Card/PendingStaffRow` (`Layout=Mobile` `1094:7310`, `354px`, `pad: 16px`, `gap: 12px`): informações no topo com quebra natural (`text-wrap: pretty`) + botões **`Recusar`** e **`Aprovar`** lado a lado (`flex: 1`, `h=44px`).
  - `Card/StaffMemberRow` (`Layout=Mobile` `1094:7394` / `1094:7437`, `354px`): identidade → `BadgesRow` em `wrap` → (se `Editable`) divisor → dropdown full-width (`322×44px`, `font-size: 16px` no web mobile para evitar auto-zoom iOS) → switch `48×44px` → botões full-width (`322×44px`) empilhados.
- **Footer Mobile (`Nav/BottomNavStaff` `1094:6563`)**: `390×64px` (`+ env(safe-area-inset-bottom)`), `padding: 8px 8px 12px 8px`, `gap: 4px`, **7 abas somente ícone (`0` nós `TEXT`)**, cada uma medindo **`50×44px`** (`>= 44×44px`): `Home`, `Evento`, `Playbook`, `Jogo`, **`Staff`** (`shield-check` `24×24`, traço `1.8px`, ativo em pílula `#0F2D52`), `Elenco`, `Perfil`.

---

## 3. Tokens Light & Dark Mode e Componentes Reutilizáveis

Alinhados ao padrão **InvoiceXpress** (`docs/design/FIGMA-REFERENCE.md` §5):

| Elemento / Token | Light Mode (Padrão) | Dark Mode (Alternativo) | Notas de Acessibilidade & CSS |
| :--- | :--- | :--- | :--- |
| Canvas / Card / Borda | `#EEF1F4` / `#FFFFFF` / `#E5E7EB` | `#0A0A0A` / `#171717` / `#262626` | Contraste de superfície com borda `1px` no Dark |
| Texto Primário / Secundário | `#111827` / `#6B7280` | `#FAFAFA` / `#A3A3A3` | Contraste `>= 4.5:1` (WCAG AA) |
| `Control/Switch` (`Off`) | Trilho `#D1D5DB`, thumb `#FFFFFF` | Trilho `#353C47`, borda `#4B5563`, thumb `#E8EAEE` | Hit area `48×44px`; `role="switch"` + `aria-checked` |
| `Control/Switch` (`On`) | Trilho `#0F2D52`, thumb `#FFFFFF` + `check` `#FFFFFF` | Trilho `#3B82F6`, thumb `#FFFFFF` + `check` `#FFFFFF` | Independência de cor: posição + glifo `check` |
| `Control/Switch` (`Focus`) | Halo `0 0 0 3px rgba(15,45,82,0.25)` | Halo `0 0 0 3px rgba(96,165,250,0.45)` | `:focus-visible` obrigatório |
| `Control/Switch` (`Disabled`) | Trilho `#E7EAEE`, borda `#E3E7EC`, thumb `#9CA3AF`, `opacity: 1` | Trilho `#2A3244`, borda `#353C47`, thumb `#6B7280`, `opacity: 1` | Nunca lavado com opacidade reduzida |
| `Badge/StaffRole` | Pílula `32px`, `r=16`, sombra dupla, ícone `14×14` (`1.6px`) + texto `14px`: `Head Coach` (`#DBEAFE`/`#0F2D52`), `Coord. Ofensivo` (`#E0F2FE`/`#0369A1`), `Coord. Defensivo` (`#FEE2E2`/`#B91C1C`), `Special Teams` (`#F3E8FF`/`#6D28D9`), `Admin` (`#FEF3C7`/`#92400E`) | Mesma família com superfícies escurecidas e texto AA (`>= 4.5:1`) | Sem borda, ícone `currentColor`, `clipsContent: false` |
| Transições | `background-color`, `border-color`, `color`, `box-shadow`, `transform` (`150ms`) | Idem + `@media (prefers-reduced-motion: reduce)` | **Proibido** `transition: all` |

---

## 4. Referências no Figma (`Navs Playbook` — `6Ix8cUX0Xaj2Q44w7A1YQC`, Página `0:1`)

### 4.1. Componentes Mestre na Section `Componentes` (`19:280`)
- **`Icon/Navigation` (`19:412` — 28 variantes)**: adicionadas 4 variantes `Icon=Staff` (`shield-check`): `Size=20 Tone=Inactive` (`1093:875`), `Size=20 Tone=Active` (`1093:879`), `Size=24 Tone=Inactive` (`1093:883`), `Size=24 Tone=Active` (`1093:887`).
- **`Control/Switch` (`1094:5585` — 8 variantes)**: Light `Off` (`1094:5138`), `On` (`1094:5556`), `Focus` (`1094:5561`), `Disabled` (`1094:5566`); Dark `Off` (`1094:5569`), `On` (`1094:5572`), `Focus` (`1094:5577`), `Disabled` (`1094:5582`).
- **`Badge/StaffRole` (`1094:5706` — 5 variantes)**: `HeadCoach` (`1094:5589`), `CoordenadorOfensivo` (`1094:5688`), `CoordenadorDefensivo` (`1094:5693`), `SpecialTeams` (`1094:5697`), `Admin` (`1094:5701`).
- **`Nav/SidebarStaff` (`1094:6463` — 3 variantes)**: `Active=Staff` (`1094:5710`), `Active=Elenco` (`1094:6333`), `Active=Home` (`1094:6398`).
- **`Nav/BottomNavStaff` (`1094:6563` — 3 variantes)**: `Active=Staff` (`1094:6464`), `Active=Elenco` (`1094:6497`), `Active=Home` (`1094:6530`).
- **`Card/PendingStaffRow` (`1094:7329` — 2 variantes)**: `Layout=Desktop` (`1094:7187`), `Layout=Mobile` (`1094:7310`).
- **`Card/StaffMemberRow` (`1094:7455` — 4 variantes)**: `Desktop/Editable` (`1094:7333`), `Desktop/ReadOnly` (`1094:7376`), `Mobile/Editable` (`1094:7394`), `Mobile/ReadOnly` (`1094:7437`).
- **`Dialog/ConfirmStaffAction` (`1094:7530` — 3 variantes)**: `Action=Recusar` (`1094:7459`), `Action=TransferirHC` (`1094:7482`), `Action=RevogarStaff` (`1094:7506`).
- **`Card/PendingStaffHomeAlert` (`1094:7555` — 2 variantes)**: `Layout=Desktop` (`1094:7531`), `Layout=Mobile` (`1094:7543`).

### 4.2. Frames da Section `Staff — Administração` (`1094:8090`)

| Estado / Cenário | Frame Desktop (`1440px`) | Frame Mobile (`390px`) |
| :--- | :--- | :--- |
| **`default` (HC / Admin)** | `D7-default` (`1094:8091`) | `M7-default` (`1094:8351`) |
| **`empty` (Pendentes vazio)** | `D7-empty` (`1094:8543`) | `M7-empty` (`1094:8723`) |
| **`loading` (Skeletons)** | `D7-loading` (`1094:8878`) | `M7-loading` (`1094:8960`) |
| **`error` (Conflito `409`)** | `D7-error` (`1094:9017`) | `M7-error` (`1094:9255`) |
| **`read-only` (Coord. não-HC)** | `D7-readonly` (`1094:9419`) | `M7-readonly` (`1094:9567`) |
| **Modal `Recusar`** | `D7-modal-recusar` (`1094:9907`) | `M7-modal-recusar` (`1094:10124`) |
| **Modal `Transferir Head Coach`** | `D7-modal-transferir` (`1094:10366`) | `M7-modal-transferir` (`1094:10584`) |
| **Modal `Revogar staff`** | `D7-modal-revogar` (`1094:10827`) | `M7-modal-revogar` (`1094:11045`) |
| **Estado `Staff Recusado` (Opção A)** | `D7-recusado` (`1094:11071`) | `M7-recusado` (`1094:11137`) |
| **Home (HC / Admin • `pendingCount > 0`)** | `D7-home-pending` (`1094:11185`) | `M7-home-pending` (`1094:11282`) |

---

## 5. Variação por Papel, Subpapel e Proteções

| Papel / Estado | Visão em `/staff` | Visão na Navegação | Regras e Proteções |
| :--- | :--- | :--- | :--- |
| **`Head Coach` / `Admin`** | Acesso total: fila de pendentes + membros ativos editáveis | 7 destinos (`TIME`: `Staff` acima de `Elenco`) | • Não aprova o próprio cadastro.<br>• `Transferir Head Coach` e `Revogar staff` ocultos/desabilitados para si mesmo, para contas `Admin` e para o único `Head Coach` (exige transferir `Head Coach` antes). |
| **Staff ativo não-HC** *(Coord. Ofensivo, Defensivo, Special Teams ou sem subpapel)* | Somente leitura: vê apenas **Membros do Staff Ativos** sem fila de pendentes e sem controles | 7 destinos (`TIME`: `Staff` acima de `Elenco`) | • Recebe `Alert Variant=Info` explicando que apenas `Head Coach` ou `Admin` administram papéis/subpapéis. |
| **`Jogador`** | Bloqueada (não acessa `/staff`) | 5 destinos (grupo `TIME` ausente) | • Aba `Staff` e aba `Elenco` não existem no DOM. |
| **`Staff Pendente`** | Bloqueada | 5 destinos (grupo `TIME` ausente) | • Vê tela bloqueante de espera na Home até decisão de `Admin` ou `Head Coach`. |
| **`Staff Recusado` (Opção A)** | Bloqueada | 5 destinos (grupo `TIME` ausente) | • Vê tela bloqueante *"Solicitação de staff recusada"* com *"Falar com o staff"* e *"Sair da conta"*, sem auto-conversão para jogador (`OQ-03` encerrada). |

---

## 6. Estados de Tela, Modais de Confirmação e Fuso (`Europe/Lisbon`)

| Estado | Comportamento visual e acessível |
| :--- | :--- |
| **`loading`** | Skeletons preservando exatamente a geometria de cabeçalho, 2 cards pendentes e cards ativos (`aria-busy="true"`, zero CLS). |
| **`empty`** | Fila de pendentes vazia exibe `"Nenhum cadastro de staff pendente no momento."` e pílula `"0 pendentes"`. |
| **`error` / Conflito `409`** | Tentativa de atribuir `Coordenador Ofensivo` ou `Coordenador Defensivo` já ocupado por outro membro retorna `409` e exibe `Alert Variant=Error` (`role="alert"`) + dropdown no estado `Error` (`#DC2626`). Em erro de rede ao aprovar/recusar/revogar, exibe alerta com ação de repetição sem perder o estado da lista. |
| **`default` / Sucesso** | Aprovar, recusar, alterar subpapel, alternar `Coordenador de Special Teams`, transferir `Head Coach` ou revogar atualiza a lista e anuncia o resultado via `aria-live="polite"`. Todas as datas/horários de solicitação são formatados em **`Europe/Lisbon`** (`DD/MM/AAAA às HH:mm`, `tabular-nums`). |
| **Confirmações (`Dialog/ConfirmStaffAction`)** | 1) **Recusar**: avisa que o solicitante não terá acesso de staff.<br>2) **Transferir Head Coach**: avisa que o titular atual deixará de ser Head Coach e passará o subpapel ao selecionado, mantendo seu vínculo de staff e eventual `Coordenador de Special Teams`.<br>3) **Revogar staff**: avisa que a conta volta a `jogador` sem ser apagada, perdendo acesso às abas `Staff`/`Elenco`, edição do playbook e justificativas. |

---

## 7. Auditoria Design Polish Gate & Handoff Frontend (`apps/web`)

### 7.1. Veredito do Gate (`docs/design/DESIGN-POLISH-GATE.md`)
- **`EV-01` (Modos Light/Dark & Contraste AA)**: Tokens Light e Dark especificados para todos os novos componentes (`Control/Switch`, `Badge/StaffRole`, `Card/*`, `Dialog/*`), contraste `>= 4.5:1` / `>= 3:1`. **`0` desvios.**
- **`EV-02` (Desktop `1440px` & Mobile `390px`)**: Validado nos 20 frames da Section `1094:8090` + `BottomNavStaff` (`390px` = `8 + 7×50 + 6×4 + 8`, zero overflow horizontal). **`0` desvios.**
- **`EV-03` (Variação por Papel)**: `Head Coach`/`Admin`, `Staff não-HC` (somente leitura), `Staff Pendente`, `Staff Recusado` (Opção A) e `Jogador` (grupo `TIME` ausente). **`0` desvios.**
- **`EV-04` (4 Estados de Tela)**: `default`, `empty`, `loading` e `error` (`409`) demonstrados no Figma e especificados acima. **`0` desvios.**
- **`EV-05` (Rastreabilidade Component-First)**: Todos os Node IDs reais registrados nesta spec e em `FIGMA-COMPONENT-INVENTORY.md`. **`0` desvios.**
- **Pilares 1–10**: Tipografia `Oxygen`, `font-size >= 16px` em selects no mobile, `tabular-nums`, `text-wrap: balance`/`pretty`, `currentColor` nos ícones Lucide (`shield-check`, `crown`, `arrow-up-right`, `shield`, `zap`, `clock`, `triangle-alert`, `user-x`, `arrow-right-left`), áreas de toque `>= 44×44px` (`50×44` nas 7 abas mobile, `48×44` no switch, `44px` nos botões), independência de cor e zero `transition: all`.
- **Veredito**: **`Approve`** (`S0 = 0`, `S1 = 0`, `S2 = 0`).

### 7.2. Checklist de Handoff (`apps/web`)
- [ ] Adicionar ícone `Staff` (`shield-check`) em `NavIcons.tsx` e posicionar `/staff` acima de `/elenco` no grupo `TIME` de `AppShell.tsx` (7 destinos para staff ativo/admin; 5 sem `TIME` para jogador/pendente/recusado).
- [ ] Garantir que as 7 abas do `BottomNav` mobile caibam em `390px` com alvo `>= 44×44px` e zero overflow horizontal.
- [ ] Criar componente `<Switch>` (`role="switch"`, `48×44px` clicável) e `<ConfirmDialog>` reutilizando a primitiva `<Dialog>`.
- [ ] Implementar rota `/staff` consumindo os endpoints de pendentes, aprovação/recusa, atribuição de subpapéis (`409`), toggle acumulável de `Coordenador de Special Teams`, transferência direta de `Head Coach` e revogação de staff.
- [ ] Atualizar `Home.tsx` para direcionar o alerta dinâmico de pendentes (`pendingCount > 0`) para `/staff` e renderizar a tela bloqueante `Staff Recusado` (Opção A).
- [ ] Formatar datas da solicitação de staff no fuso **`Europe/Lisbon`**.
