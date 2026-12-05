# Tela 5: Elenco — Exclusiva do Staff (`docs/design/screens/elenco.md`)

## 1. Objetivo

Oferecer ao **staff** o controle completo e atualizado do **elenco** do time: filtrar jogadores por **unidade**, **posição** e **status do elenco** (`disponivel`, `indisponivel`, `lesionado`, `reformado`), alterar o status do elenco de qualquer jogador com **observação** e **data prevista de retorno** (quando `lesionado`), acompanhar a taxa de comparecimento em treinos, pré-cadastrar jogadores que ainda não criaram conta no app e — exclusivamente para o **head coach** — aprovar ou recusar cadastros de staff **pendentes**, conceder cumulativamente o subpapel de **coordenador de special teams** e remover o papel de staff.

> **Regra de navegação do spec**: A aba **Elenco** não aparece na barra de navegação para o papel **jogador** e é a **única** porta de entrada para a lista de companheiros — a consulta somente leitura que existia no **Perfil** (e no resumo da tela **Jogo**) foi **removida por completo** em 2026-12-01, sem link de substituição. Consequência registrada em `OPEN-QUESTIONS.md` (OQ-01): as histórias `13` e `14` deixam de ter superfície para o jogador.

Histórias do spec atendidas: `8`, `9`, `10`, `13`, `14`, `15`, `16`, `17`, `18`, `19`, `56`, `71`, `75`, `76`, `77`.

---

## 2. Hierarquia Visual e Layout

### Mobile (`320px–767px`) — Footer Somente Ícone (Staff • 6 abas)

> **Decisão visual (`2026-12-03`, alinhada ao Figma `D1`/`M4`)**: a tela **Elenco** segue estritamente o layout enxuto do Figma **`Navs Playbook`**, **sem** cartões de contadores por status no topo, **sem** subtítulo abaixo do título e **sem** botão `"+ Registrar jogador no elenco"` no cabeçalho da tela. O cabeçalho exibe apenas `"Elenco"` e a pílula de contagem total (`45 jogadores`).
>
> O rodapé mobile (`M4`/`M5`) exibe **somente o ícone** (`24×24`, Lucide, `stroke-width: 1.8px`) de cada destino (Home, Evento, Playbook, Jogo, Elenco, Perfil), sem rótulo visível, mantendo alvo `>= 44×44px` (`58×44` no Figma), nome acessível via `aria-label`/`sr-only` e **Elenco** (`users`) destacado em pílula `#0F2D52` com ícone branco.
1. **TopBar Mobile (`MobileTopbar` `2:1978`, `390×56px`)**:
   - Fundo `#F5F7F9`, marca `Navigators` (`NavigatorsMark` `28×28` `#0F2D52` + `"Navigators"` `16px Bold`) à esquerda e `Avatar` circular do usuário (`32×32`, `#E0ECFF` / `#0F2D52`) à direita.
2. **Cabeçalho da Tela (`TitleRow` `2:1986`)**:
   - Título `"Elenco"` (`Oxygen Bold 28px`, `ls: -1.5%`, `#111827`) à esquerda + pílula de contagem total `"45 jogadores"` (`#E0ECFF` / `#0F2D52`, `Oxygen Bold 11px`, `r: 999px`, sem prefixo `"Total"`) à direita.
   - Sem subtítulo, sem cards de resumo por status e sem botão de pré-cadastro no cabeçalho.
3. **Barra de Busca e Filtros Combináveis do Elenco (História 18)**:
   - Busca textual full-width (`SearchInput` `2:1990`, `354×44px`, `r=13px`, `#FFFFFF`, `1px #D1D5DB`): placeholder `"Pesquisar por nome ou posição..."` (`Oxygen Regular 15px`, `#6B7280`) com lupa (`"⌕"`) à direita.
   - Linha única de 3 filtros dropdown (`InlineFilters` `2:1993`, `354×44px`, instâncias de `Input/FilterSelect` `19:472` com popover `Input/Dropdown` `54:667` / `Input/DropdownItem` `54:638`, `h=44px`, `r=12px`, chevron `14×14` com rotação `180°` em `100ms`, navegação completa por teclado e `role="combobox"`/`role="listbox"`/`role="option"`):
     - **Unidade** (`FilterUnidade` `71:284` em `M4`, rótulo interno `"Unid.:"`): `Todas`, `Ofensiva`, `Defesa`, `Special teams`.
     - **Posição** (`FilterPosicao` `71:289` em `M4`, rótulo interno `"Pos.:"`): `Todas`, `QB`, `RB`, `FB`, `WR`, `TE`, `OL`, `DL`, `LB`, `CB`, `S`, `K`, `P`, `LS`, `KR/PR`, `Gunner`.
     - **Status do elenco** (`FilterStatus` `71:294` em `M4`, rótulo interno `"Status:"`): `Todos`, `Disponível`, `Indisponível (Todos)`, `Indisponível (Justificada)`, `Indisponível (Injustificada)`, `Indisponível` com o Lucide `clock` (`16×16`, traço `1.5`, `#1E40AF`), `Lesionado`, `Reformado`. As outras opções não mudam. O trigger fechado continua `Status: Todos`. O popover é o `Input/Dropdown` genérico; a lista acima é o rótulo de cada opção.
4. **Bloco Condicional — Cadastros de Staff Pendentes e Gestão de Subpapéis (Exclusivo Head Coach, histórias 9, 10, 75, 76)**:
   - Fora do cabeçalho estático de `M4`/`D1`; renderizado apenas para o **head coach** quando houver solicitações de staff com estado `pendente` (ADR-0005) ou via seção dedicada expansível `"Membros do Staff Ativos"` (aprovar/recusar com botões `44px`, conceder `Coordenador de Special Teams` aditivo e remover papel de staff com confirmação).
5. **Lista de Cartões de Jogador do Elenco (`StaffRowCards` `2:1996`)**:
   - Cada cartão (`RowCard`, `r=13px`, `#FFFFFF`, `box-shadow: 0 2px 4px rgba(15, 23, 42, 0.06)`, `pad: 14px 16px`, `gap: 10px`) exibe:
     - `TopRow`: micro-rótulo `"Jogador"` + nome do jogador (e selo `"Pré-cadastrado"` se aplicável — história 77) + badge curto à direita (`Disponível`, `Lesionado`, `Reformado`); para badges longos de indisponibilidade, linha dedicada `StatusBadgeRow` logo abaixo do nome.
     - `MetaColumns`: `Unidade` (`140px`) + `Posições` (`160px`, com instância opcional de `Badge/PositionPill` `Status=Pendente`).
     - Emblema de **Status do elenco** (`Badge/RosterStatus` `19:518`): pílula sem glifo e sem borda. Texto `Oxygen Regular 16px`, `line-height: 24px`, num tom escuro da mesma família do preenchimento (não `#000000`). Padding `4px 16px`, `radius: 16px`, altura `32px`. Sombra `0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)`. Só a variante pendente leva o Lucide `clock`.
       - `Disponível` (`19:510`, fundo `#DCFCE7`, texto `#065F46`)
       - `Indisponível` (`19:512`, fundo `#FFF085`, texto `#92400E`) e `Indisponível (Justificada)` (`71:179`, mesmo par) — a justificada exibe o **motivo informado pelo jogador** e/ou **observação** do staff (ex.: `"Viagem a trabalho até 20/12"` — história 16)
       - `Indisponível (Injustificada)` (`71:181`, fundo `#FFEDD5`, texto `#9A3412`) — usada também para suspensão disciplinar com observação (sem criar um 5º status)
       - `Indisponível` + Lucide `clock` (`71:183`, fundo `#DBEAFE`, texto `#1E40AF`, ícone `16×16` traço `1.5` na cor do texto, `gap` `6`) — quando o jogador enviou indisponibilidade pelo Perfil e aguarda classificação do staff
       - `Lesionado` (`19:514`, fundo `#FEE2E2`, texto `#B91C1C`) — exibe a **data prevista de retorno** (ex.: `"Retorno: 05/12/2026 • Entorse no tornozelo"`) em `#991B1B` (história 17). `#991B1B` é a cor da linha de retorno, não a do texto da pílula
       - `Reformado` (`19:516`, fundo `#E7EAEE`, texto `#4B5563`)
     - `ColObservacao`: micro-rótulo dinâmico (`Motivo / Observação`, `Motivo (enviado pelo jogador)` ou `Observação / Retorno`) + texto direto sem caixa interna.
     - Botão secundário full-width **`"Alterar status"`** (`min-height: 44px`, `Button / Variant=Secondary` `19:422`) navega para `/elenco/ajustar-status/:jogadorId` — obrigatório em **todos** os cartões no app web. O rótulo do botão permanece **"Alterar status"**. Não abre modal.
6. **Subpágina Alterar status** — spec completa na seção [Subpágina Alterar status do elenco](#subpágina-alterar-status-do-elenco). `Dialog/EditRosterStatus` (`71:198`) permanece na biblioteca e **não** é o destino do botão.

### Desktop (`>= 1024px`) — Sidebar com Ícone + Rótulo (`D1`)
- Navegação lateral esquerda fixa (`Sidebar (Staff)` `2:1225`, `220×960`, `#F5F7F9`, sombra direita `2px 0 8px rgba(15, 23, 42, 0.07)`) com grupos `CAMPO` (`Home`, `Evento`, `Playbook`, `Jogo`), `TIME` (`Elenco` ativo em pílula `#0F2D52`), `CONTA` (`Perfil`) — cada item `184×44px` com ícone Lucide `20×20` (`stroke-width: 1.5px`) + rótulo `Oxygen 14px` — e `UserFooter` no rodapé.
- Área de conteúdo (`ContentArea` `2:1263`, fundo canvas `#EEF1F4`, `padding: 40px 48px`, `gap: 24px`, largura útil `1124px`):
  1. `TitleBar` (`2:1264`): apenas o título `"Elenco"` (`Oxygen Bold 32px`, `ls: -2%`, `#111827`) — **sem** subtítulo, **sem** cartões de resumo por status e **sem** botão de ação no cabeçalho.
  2. `SearchAndFilterBar` (`2:1266`, linha única `1124×44px`, `justify-content: space-between`): `SearchInput` (`310×44px`, placeholder `"Pesquisar por nome ou posição..."`, lupa `"⌕"` à direita) à esquerda + grupo `InlineFilters` (`608×44px`, `gap: 10px`) à direita com os 3 dropdowns `Input/FilterSelect` (`Unidade: Todas`, `Posição: Todas`, `Status: Todos`) seguidos por `TotalCount` (`"Total"` + pílula `"45 jogadores"`).
  3. Lista `RosterRowCards` (`2:1281`, `gap: 12px`) em formato **Row-Cards InvoiceXpress** (sem `<table>` / sem `<thead>`), com micro-rótulos inline por coluna (`ColStatus`, `ColJogador`, `ColUnidade`, `ColPosicoes`, `ColContext` e botão `Alterar status`). O botão **`"Alterar status"`** (`Button / Variant=Secondary` `19:422`, `141×44px` na linha desktop) navega para `/elenco/ajustar-status/:jogadorId`. O rótulo permanece **"Alterar status"**.

---

## 3. Estados da Tela e dos Componentes

| Estado | Comportamento visual e acessível |
| :--- | :--- |
| **Carregando (`loading`)** | Skeleton para a pílula de contagem total (`Total · N jogadores`), barra de busca/filtros e 6 Row-Cards da lista de jogadores (`aria-busy="true"`). |
| **Vazio (`empty`)** | 1) Nenhum jogador corresponde à combinação de filtros (`Unidade + Posição + Status`): `"Nenhum jogador encontrado para os filtros aplicados"` + botão `"Limpar filtros"` (e pílula exibe `0 jogadores`).<br>2) Fila de aprovação de staff vazia (para head coach): `"Nenhum cadastro de staff pendente no momento."` |
| **Erro (`error`)** | Falha ao salvar o status na subpágina `/elenco/ajustar-status/:jogadorId`: a página permanece aberta, mostra o alerta `role="alert"` `"Não foi possível salvar a alteração de status do elenco."` e o botão primário passa a `"Tentar novamente"`. Falha ao aprovar staff continua na superfície dessa fila. |
| **Sucesso (`default`)** | Salvar com sucesso **sai** da subpágina e volta para `/elenco`. O Row-Card do jogador e a pílula de contagem total atualizam na hora. O aviso (`"Status do elenco de Lucas Mendes atualizado para Lesionado (retorno previsto: 05/12)"`) é anunciado em `aria-live="polite"` na lista. Não há modal de sucesso. |

---

## 4. Variação por Papel e Subpapel

- **Staff — Head Coach**:
  - Acesso completo à gestão do elenco (filtros, edição de status do elenco, observação, data prevista de retorno, pré-cadastro de jogador).
  - Acesso exclusivo à fila de **aprovação ou recusa de cadastros de staff pendentes** (histórias 9, 76), concessão do subpapel aditivo de **coordenador de special teams** (história 10) e **remoção do papel de staff** (história 75).
- **Staff — Coordenadores (`Ofensivo`, `Defensivo`, `Special teams`) e Staff Ativo**:
  - Acesso completo aos filtros do elenco, alteração de status do elenco, registro de observação, data prevista de retorno, taxa de comparecimento e registro de jogador ainda não cadastrado.
  - Visualizam a lista de membros do staff em modo leitura (os botões de aprovar/recusar staff e alterar subpapéis são exclusivos do head coach).
- **Jogador**:
  - **Não vê a aba Elenco na navegação principal.**
  - **Não vê** o botão `"Alterar status"` nem a rota `/elenco/ajustar-status/:jogadorId`.
  - **Não tem mais** atalho de consulta ao elenco no Perfil/Jogo: a lista de companheiros (`Nome`, `Unidades`, `Posições` e `Status do elenco`) deixou de ser exposta ao jogador junto com a remoção do modal/gaveta (2026-12-01).

---

## 5. O que NÃO aparece para Jogador

1. **A aba Elenco na barra inferior (mobile, exibida somente como ícone `users`) ou na navegação lateral (desktop, ícone + rótulo)** (regra expressa na seção "Telas do MVP" do spec: *"A aba Elenco não aparece para jogador"*).
2. **Controles de alteração de status do elenco, edição de observação e edição de data prevista de retorno** (histórias 15, 16, 17).
3. **Formulário para registrar jogador pré-cadastrado no elenco** (história 77).
4. **Fila de cadastros de staff pendentes, concessão de subpapel de coordenador de special teams e revogação de papel de staff** (histórias 9, 10, 75, 76).
5. **Relatório administrativo de taxa de comparecimento de todos os jogadores** para cobrança de padrão de ausência (história 56).

---

## Subpágina Alterar status do elenco

Rota fechada: **`/elenco/ajustar-status/:jogadorId`**. O parâmetro `:jogadorId` é obrigatório. A rota só é alcançada pelo botão **"Alterar status"** do cartão daquele jogador (desktop e mobile). Staff only. O jogador não vê o botão nem a rota.

O rótulo do botão continua **"Alterar status"**. O título da página continua **"Alterar status do elenco"**. O segmento `ajustar-status` é só da URL.

`Dialog/EditRosterStatus` (`71:198`) permanece na biblioteca e não é esticado para virar página. A subpágina é uma instância de `Form/EditRosterStatus` (`111:232`) no shell já aprovado de Elenco. A lista `D1` (`2:1224`) e `M4` (`2:1977`) não foi redesenhada.

Arquivo Figma **Navs Playbook** `6Ix8cUX0Xaj2Q44w7A1YQC`, página `0:1`. Seção **`Elenco — Alterar status`** `111:272` (`9160×2143`, à direita da seção Elenco).

### Shell

Os frames copiam o chrome aprovado de `D1` / `M4`. A aba **Elenco** permanece ativa. Busca, filtros e lista saem só destes frames.

| Viewport | Frame | Shell |
| :--- | :--- | :--- |
| Desktop `1440×960` | `D6-*` | `Sidebar (Staff)` `220×960`, clone de `D1` `2:1225`. Conteúdo `1220×960`, fundo `#EEF1F4`, `padding: 40px 48px`, `gap: 24px`, largura útil `1124px`. |
| Mobile | `M6-*` | `MobileTopbar` `390×56` (clone de `M4` `2:1978`: marca + avatar) e `BottomNav (Staff • 6 abas)` `390×64` (clone de `M4` `2:2071`). Conteúdo entre os dois, `padding: 14px 18px`, `gap: 14px`, largura útil `354px`. |

No app, top bar e bottom nav ficam fixos e o miolo rola. No Figma o frame cresce quando o formulário passa de `844px`, com a bottom nav **abaixo** do formulário (sem sobrepor os botões). Alturas estáticas:

| Estado | Desktop | Mobile |
| :--- | :--- | :--- |
| Padrão | `D6-padrao — Alterar status` `111:273` `1440×960` | `M6-padrao — Alterar status` `111:507` `390×844` (conteúdo `FILL` `724`) |
| Indisponível | `D6-indisponivel — Alterar status` `116:311` `1440×960` | `M6-indisponivel — Alterar status` `116:376` `390×905` (conteúdo `HUG` `785`) |
| Lesionado | `D6-lesionado — Alterar status` `116:418` `1440×960` | `M6-lesionado — Alterar status` `116:483` `390×844` (conteúdo `FILL` `724`) |
| Erro de validação do tipo | `D6-erro-validacao — Alterar status` `116:525` `1440×960` | `M6-erro-validacao — Alterar status` `116:590` `390×941` (conteúdo `HUG` `821`) |
| Erro de salvamento | `D6-erro-salvamento — Alterar status` `116:632` `1440×960` | `M6-erro-salvamento — Alterar status` `116:697` `390×979` (conteúdo `HUG` `859`) |
| Salvando | `D6-salvando — Alterar status` `116:739` `1440×960` | `M6-salvando — Alterar status` `116:804` `390×905` (conteúdo `HUG` `785`) |

### Cabeçalho da página

`PageHeader`, coluna, `gap: 8px`, sem padding próprio.

1. **`BackToElenco`**: instância de `Link / Variant=Back` (`23:668`), `75×44px`, rótulo **"← Voltar"**. Destino `/elenco`. Substitui o fechar do modal. Alvo `>= 44×44px`.
2. **`PageTitle`**: **"Alterar status do elenco"**.
   - Desktop: `Oxygen Bold 32px`, `letter-spacing: -2%`, `#111827`, altura `40px`. Header `92px`.
   - Mobile: `Oxygen Bold 28px`, `letter-spacing: -1.5%`, `#111827`, altura `35px`. Header `87px`. O título pode quebrar; nos frames de amostra cabe em uma linha.

Não há subtítulo, busca, filtros nem pílula de contagem nesta rota.

### Formulário `Form/EditRosterStatus` (`111:232`)

Coluna transparente, `gap: 16px`, sem fill, sem stroke e sem sombra. Dois filhos, nesta ordem:

1. **`FormCard` (`139:651`)** — cartão branco. `radius: 16px`, stroke `1px solid #E5E7EB`, sombra `0 2px 4px rgba(15, 23, 42, 0.06)`, `padding: 24px`, `gap: 16px`, layout vertical. Ocupa **100% da largura útil** e a altura que sobra acima dos botões. O miolo do formulário fica aqui.
2. **`FormFooter` (`111:267`)** — fora do cartão, depois do stroke e do fundo branco, no fim da área de conteúdo.

Medidas da instância na página:

- Desktop: instância **`1124×764`**. Cartão **`1124×704`**. Campos internos medem `1074px` de largura. Não há faixa vazia ao lado do cartão.
- Mobile no frame `390×844`: instância **`354×595`**. Cartão **`354×535`**. Campos internos medem `304px`.
- Mobile quando o miolo passa de `844px`: o cartão abraça o conteúdo, o frame cresce e os botões ficam abaixo do cartão. A bottom nav fica abaixo dos botões.

O mestre deixa todos os blocos condicionais visíveis para as instâncias poderem ocultá-los. No app, renderizar só os blocos da regra abaixo. O mestre não é uma tela. A pré-visualização do mestre na seção Componentes continua com largura de componente `640px`; nas telas a instância é `FILL` da coluna útil.

Rótulos de campo: `Oxygen Bold 13px`, `#111827`, `gap: 6px` até o controle. Controles `min-height: 44px`.

| Bloco | Quando aparece | Medida e tipo |
| :--- | :--- | :--- |
| `PlayerRow` | Sempre | Coluna, `gap: 8px`. `PlayerIdentity` (coluna, `gap: 2px`): sobretítulo **"Jogador"** `Oxygen Regular 11px` `#6B7280` + nome `Oxygen Bold 15px` `#111827`, quebra de linha. Abaixo, `Badge/RosterStatus` (`19:518`) alinhado à esquerda. O badge é o **status já salvo** do jogador (o mesmo da lista). Não acompanha o dropdown antes de salvar. Identidade nos frames: `"{Nome} • {Unidades} ({Posições})"`. |
| `FieldStatus` | Sempre | Rótulo **"Status do elenco"**. `Input/Dropdown` (`54:667`). Opções, nesta ordem: `Disponível`, `Indisponível`, `Lesionado`, `Reformado`. Altura do campo `66px` (rótulo `16` + `gap 6` + trigger `44`). |
| `ReasonBlock` | Status do dropdown = `Indisponível` **e** existe motivo informado pelo jogador | Somente leitura. `padding: 12px 14px`, `gap: 4px`, `radius: 10px`, fill `#F6F8FA`, stroke `1px #E3E7EC`. Rótulo **"Motivo informado pelo jogador"** `Oxygen Bold 12px` `#374151`. Valor `Oxygen Regular 13px` `#374151`. Some nos outros status. |
| `FieldTipo` | Status do dropdown = `Indisponível` | Rótulo **"Tipo de indisponibilidade *"** (asterisco faz parte do rótulo). `Input/Dropdown`. Opções: `Justificada`, `Injustificada`. Vazio: prompt **"Selecione"**. Obrigatório antes de salvar. |
| `TipoError` | `Indisponível` e o tipo ainda está vazio no submit | `Oxygen Regular 12px` `#DC2626`, abaixo do dropdown: **"Escolha se a indisponibilidade é justificada ou injustificada."** O dropdown usa `Input/Dropdown / State=Error` (`54:663`): borda `1px #DC2626` e halo `0 0 8px rgba(220, 38, 38, 0.25)`. A página não navega. |
| `FieldData` | Status do dropdown = `Lesionado` | Rótulo **"Data prevista de retorno"** sem asterisco. `Input/TextField / State=Default` (`19:455`), `type="date"`. Opcional. Rejeita data passada no fuso `America/Sao_Paulo` com o texto já usado no formulário: **"A data prevista de retorno não pode estar no passado."** Limpa o valor ao trocar para outro status. Não há frame separado de erro de data. |
| `FieldObservacao` | Sempre | Rótulo **"Observação"**. `Input/Textarea` (`71:194`), `min-height: 96px`, opcional, máximo **500** caracteres. Sem contador na interface. Placeholder quando vazio: **"Observação interna do staff, suspensão ou retorno..."**. |
| `InfoNote` | Sempre | `padding: 10px 12px`, `radius: 10px`, fill `#EFF6FF`, stroke `1px #BFDBFE`. Texto `Oxygen Regular 12px` `#1E3A8A`: **"Alterar o status do elenco atualiza o cadastro geral do jogador e não altera a disponibilidade de um jogo específico."** Desktop `37px` (1 linha na largura nova). Mobile `67px` (3 linhas). |
| `SaveAlert` | Só depois de falha ao salvar | Dentro do cartão, depois da nota. O rodapé de botões não entra no cartão. `padding: 12px 14px`, `radius: 10px`, fill `#FEF2F2`, stroke `1px #FECACA`. Texto `Oxygen Regular 13px` `#991B1B`, `role="alert"`: **"Não foi possível salvar a alteração de status do elenco."** Desktop `42px`. Mobile `58px` (quebra em 2 linhas). |
| `FormFooter` | Sempre, fora do cartão | Linha, `gap: 12px`, sem padding, altura `44px`, `16px` abaixo do cartão, botões alinhados à direita (`primaryAxisAlignItems: MAX`). `BtnCancelar`: `Button / Variant=Secondary` (`19:422`), rótulo **"Cancelar"**, `109×44`. `BtnSalvar`: `Button / Variant=Primary` (`19:420`), rótulo **"Salvar alteração"**, `156×44`. **"Tentar novamente"** mede `170×44`. |

### O que cada frame mostra

| Estado | Jogador de amostra | Badge salvo | Dropdown | Blocos extras | Botão primário |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Padrão | Gabriel Silva • Ofensiva, Special teams (WR, KR) | `Status=Disponivel` `19:510` | `Disponível`, `State=Closed` `54:641` | Observação preenchida **"Apto para jogo"** | **Salvar alteração** |
| Indisponível | Thiago Almeida • Defesa, Special teams (DL) | `Status=IndisponivelJustificada` `71:179` | `Indisponível` | Motivo **"Viagem a trabalho até 20/12"**; tipo **"Justificada"** | **Salvar alteração** |
| Lesionado | Lucas Mendes • Defesa, Special teams (LB) | `Status=Lesionado` `19:514` | `Lesionado` | Data **"05/12/2026"**; observação **"Entorse no tornozelo"** | **Salvar alteração** |
| Erro de validação | Mateus Ferreira • Ofensiva, Defesa (WR, CB) | `Status=IndisponivelPendente` `71:183` | `Indisponível` | Motivo **"Compromisso familiar — em análise"**; tipo vazio **"Selecione"** em `State=Error`; `TipoError` visível | **Salvar alteração** |
| Erro de salvamento | Thiago Almeida • Defesa, Special teams (DL) | `Status=IndisponivelJustificada` `71:179` | `Indisponível` | Igual ao estado Indisponível, mais `SaveAlert` | **Tentar novamente** (`Variant=Primary`) |
| Salvando | Thiago Almeida • Defesa, Special teams (DL) | `Status=IndisponivelJustificada` `71:179` | `Indisponível`, `State=Disabled` `54:659` | Tipo `State=Disabled`; observação `Input/Textarea / State=Disabled` `71:192`. Fill desabilitado `#E7EAEE`. Sem `SaveAlert` e sem spinner | **Salvando…** (`Button / Variant=Disabled` `19:431`) |

Nos frames de Indisponível, erro de validação, erro de salvamento e salvando a observação está vazia: o texto visível é o placeholder, não um valor salvo.

### Voltar, cancelar, erro e sucesso

- **← Voltar** e **Cancelar** navegam para `/elenco` em qualquer estado, inclusive salvando. Cancelar continua o botão secundário habilitado. Esta spec não define se a requisição em curso é abortada.
- **Salvar alteração** com status `Indisponível` e tipo vazio não envia: mostra `TipoError` e o dropdown em erro.
- Data passada em `Lesionado` não envia e mostra **"A data prevista de retorno não pode estar no passado."**
- Falha de rede ou de servidor: permanece na rota, mostra `SaveAlert` e troca o primário para **Tentar novamente**, que reenvia o mesmo payload.
- Sucesso: navega para `/elenco` e a lista anuncia a mudança em `aria-live="polite"`. Sem segundo modal.

### PNGs

Os arquivos em `docs/design/screens/exports/elenco-ajustar-status/` são o export anterior, com o cartão a `640px` e os botões dentro do cartão. A cota mensal de leitura do Figma MCP no plano Starter esgotou de novo antes de um PNG novo ficar completo. Nenhum arquivo desta pasta foi substituído neste ajuste. As medidas vigentes são as desta seção, não as desses PNGs.

`@1x` no disco (defasado):

Os 12 frames têm `@1x`:

- `D6-padrao.png` `1440×960` (`111:273`)
- `M6-padrao.png` `390×844` (`111:507`)
- `D6-indisponivel.png` `1440×960` (`116:311`)
- `M6-indisponivel.png` `390×909` (`116:376`)
- `D6-lesionado.png` `1440×960` (`116:418`)
- `M6-lesionado.png` `390×844` (`116:483`)
- `D6-erro-validacao.png` `1440×960` (`116:525`)
- `M6-erro-validacao.png` `390×945` (`116:590`)
- `D6-erro-salvamento.png` `1440×960` (`116:632`)
- `M6-erro-salvamento.png` `390×983` (`116:697`)
- `D6-salvando.png` `1440×960` (`116:739`)
- `M6-salvando.png` `390×909` (`116:804`)

`@2x` neste diretório:

- `D6-padrao@2x.png` `2880×1920` (`111:273`)
- `M6-padrao@2x.png` `780×1688` (`111:507`)
- `D6-indisponivel@2x.png` `2880×1920` (`116:311`)
- `M6-indisponivel@2x.png` `780×1818` (`116:376`)
- `D6-lesionado@2x.png` `2880×1920` (`116:418`)
- `M6-lesionado@2x.png` `780×1688` (`116:483`)
- `M6-erro-validacao@2x.png` `780×1890` (`116:590`)

Cinco frames ainda não têm PNG `@2x`. Os `@2x` que existem também mostram o layout anterior. No layout atual, um export em escala 2 teria:

- `D6-erro-validacao` (`116:525`), `2880×1920`
- `D6-erro-salvamento` (`116:632`), `2880×1920`
- `D6-salvando` (`116:739`), `2880×1920`
- `M6-erro-salvamento` (`116:697`), `780×1958`
- `M6-salvando` (`116:804`), `780×1810`

---

## Spec pixel-perfect da linha do elenco (D1/M4)

Extraída ao vivo da sessão do Figma **`Navs Playbook`** (`6Ix8cUX0Xaj2Q44w7A1YQC`, página `0:1`) em `2026-12-03` sem alterações no arquivo fonte:
- **Frames inspecionados**: `D1` (`2:1224`, Desktop `1440×960`, 7 `RowCard`s em `RosterRowCards` `2:1281`) e `M4` (`2:1977`, Mobile `390×844`, 4 `RowCard`s em `StaffRowCards` `2:1996`).
- **Componentes mestre inspecionados**: `Card/RosterRow` (`19:648` — `Layout=Desktop` `19:624`, `Layout=Mobile` `19:637`) e `Badge/RosterStatus` (`19:518` — 7 variantes).

### 1. Arquitetura da Lista no Desktop (`D1` — `2:1224`)

O desktop (`D1`) **não** utiliza `<table>` com cabeçalho fixo superior (`<thead>`). Seguindo o padrão **InvoiceXpress**, a lista (`RosterRowCards` `2:1281`, `width: 1124px`, `layout: VERTICAL`, `gap: 12px`, `padding: 0`) é composta por **Row-Cards individuais**, onde cada coluna traz o próprio **micro-rótulo inline (`11px Oxygen Regular #6B7280`)** `4px` acima do valor.

- **Container `RowCard` (`2:1282`, `2:1301`, `2:1318`, `2:1335`, `2:1352`, `2:1369`, `2:1386`)**:
  - Dimensão: `width: 1124px` (`100%` da área útil), `min-height: 76px` (`76px` exatos no Figma com botão `44px` + padding vertical `16px`).
  - Layout: `HORIZONTAL`, `align-items: center`, `justify-content: space-between`, `gap: 10px`, `padding: 16px 24px`.
  - Superfície: `background: #FFFFFF` (`opacity: 1`), `border-radius: 13px`, `border: none` (no `Card/RosterRow` mestre `19:624` usa `1px solid #E5E7EB`), `box-shadow: 0 2px 4px rgba(15, 23, 42, 0.06)`.
  - `grid-template-columns` equivalente para implementação responsiva fiel (evitando colisões de textos longos sem perder a proporção do Figma):
    `minmax(240px, 242px) minmax(150px, 1.05fr) minmax(140px, 1.1fr) minmax(110px, 0.95fr) minmax(220px, 1.6fr) auto` com `min-width: 0` em cada célula e `overflow-wrap: anywhere`.

| Ordem | Coluna (Node IDs em `D1`) | Largura Figma | Micro-rótulo (`11px`) | Valor / Conteúdo | Tipografia exata (`Oxygen`) | Cores (`hex` / `opacity`) | Alinhamento & Espaçamento |
| :---: | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | **`ColStatus`** (`2:1283`, `2:1319`, `2:1336`, `2:1353`, `2:1387`) | `242px` fixos, exceto `2:1353` | *(nenhum)* | Pílula `Badge/RosterStatus` (`19:518`) | `Oxygen Regular 16px`, `line-height: 24px`, `letter-spacing: 0%`, `text-case: original`, tom escuro da família do fundo | Ver tabela de badges abaixo | `HORIZONTAL`, `align: center`, `justify: flex-start`, `gap: 8px`, `wrap` ligado, `clip` desligado. `2:1353` (Mateus) é hug `276`: a pílula `71:276` mede `276×32` e, em `242` fixos, cobria o nome |
| 2 | **`ColJogador`** (`2:1286`, `2:1322`, `2:1339`, `2:1356`, `2:1390`) | `150px` | `"Jogador"` (`2:1287`) | Nome do jogador (ex.: `"Thiago Almeida"` `2:1341`) | Rótulo: `Oxygen Regular 11px` (`auto`, `0%`)<br>Valor: `Oxygen Bold 15px` (`auto`, `0%`) | Rótulo: `#6B7280` (`1.0`)<br>Valor: `#111827` (`1.0`) | `VERTICAL`, `gap: 4px`, `align: flex-start` |
| 3 | **`ColUnidade`** (`2:1289`, `2:1325`, `2:1342`, `2:1359`, `2:1393`) | `140px` | `"Unidade"` (`2:1290`) | Unidades separadas por vírgula (ex.: `"Defesa, Special teams"` `2:1344`) | Rótulo: `Oxygen Regular 11px`<br>Valor: `Oxygen Regular 15px` (`auto`, `0%`) | Rótulo: `#6B7280` (`1.0`)<br>Valor: `#374151` (`1.0`) | `VERTICAL`, `gap: 4px`, `align: flex-start` |
| 4 | **`ColPosicoes`** (`2:1292`, `2:1328`, `2:1345`, `2:1362`, `2:1396`) | `110px`, exceto Gabriel `2:1292` em `360` | `"Posições"` (`2:1293`) | `PosValue` (`2:1294`, `HORIZONTAL`, `gap: 8px`, hug `300×32`, `clip` desligado): siglas (ex.: `"WR, KR"` `2:1295`) + instância opcional `Badge/PositionPill` `Status=Pendente` (`624:668` em `D1`). No canvas ela é o primeiro filho da linha, à esquerda das siglas, sem sobrepor o texto | Rótulo: `Oxygen Regular 11px`<br>Siglas: `Oxygen Regular 15px`<br>Pílula: chrome de `Badge/PositionPill` | Rótulo: `#6B7280`<br>Siglas: `#111827`<br>Pílula: bg `#FEF3C7`, texto `#92400E` | `VERTICAL`, `gap: 4px`, `align: flex-start`, `clip` desligado (`PosValue` `align: center`). Em Gabriel a coluna `360` não cabe ao lado das outras na linha de `1124`, então a row `2:1282` (`wrap` ligado, `gap` horizontal Auto, `gap` vertical `10`, `clip` desligado) manda o bloco de posições para a linha de baixo. A row ficou `1124×136` |
| 5 | **`ColContext`** (`2:1298`, `2:1332`, `2:1349`, `2:1366`, `2:1400`) | `220px` | Dinâmico por status (ver Seção 2) | Texto direto de motivo / observação / retorno (sem aspas, sem ícone, sem caixa interna) | Rótulo: `Oxygen Regular 11px` (`auto`, `0%`)<br>Valor: `Oxygen Regular 14px` (`auto`, `0%`) | Rótulo: `#6B7280` (`1.0`)<br>Valor: `#374151` (`1.0`) ou **`#991B1B`** (`1.0`, quando `Lesionado`) | `VERTICAL`, `gap: 4px`, `align: flex-start` |
| 6 | **`Button: Alterar status`** (`71:266`, `71:270`, `71:274`, `71:278`, `71:282`) | `141px` × `44px` | *(nenhum)* | Instância de `Button / Variant=Secondary` (`19:422`) com rótulo `"Alterar status"` | `Oxygen Bold 14px` (`auto`, `0%`) | Bg `#FFFFFF` (`1.0`), stroke `1px solid #E3E7EC`, texto `#0F2D52` (`1.0`), `box-shadow: 0 3px 1px rgba(0, 0, 0, 0.15)` | `HORIZONTAL`, `align/justify: center`, `pad: 12px 24px`, `r: 12px`, `min-height: 44px` |

> **Nota de quebra/truncamento (Desktop `D1`)**: no Figma, os nós `TEXT` em `ColContext` usam `textTruncation: DISABLED` (`maxLines: null`, `textAutoResize: WIDTH_AND_HEIGHT`), o que em textos longos faz o mock estático encostar na coluna vizinha. Na implementação web (`apps/web`), cada célula deve ter `min-width: 0` e permitir quebra de linha natural (`white-space: normal; overflow-wrap: anywhere`) — sem truncar silenciosamente o motivo do jogador.

### 2. Hierarquia da Célula de Motivo / Observação / Retorno (`ColContext` em `D1` e `ColObservacao` em `M4`)

Em **todos** os estados no Figma, a célula segue a mesma estrutura limpa de **2 linhas verticais (`micro-rótulo` + `texto direto`)**, **sem** caixa interna, **sem** aspas e **sem** ícone lateral:

| Status / Variante | Exemplo Real no Figma (`D1` / `M4`) | Micro-rótulo exato (`11px #6B7280`) | Formato & Texto no Figma | Cor do Valor (`14px` D1 / `13px` M4) |
| :--- | :--- | :--- | :--- | :--- |
| **`Indisponível (Justificada)`** | `Thiago Almeida` (`D1` `2:1335` → `ColContext` `2:1349`; `M4` `2:2053` → `ColObservacao` `2:2068`) | **`Motivo / Observação`** (`2:1350` / `2:2069`) | `"Viagem a trabalho até 20/12"` (`2:1351` / `2:2070`) | `#374151` (`opacity: 1`) |
| **`Indisponível` + relógio** | `Mateus Ferreira` (`D1` `2:1352` → `ColContext` `2:1366`) | **`Motivo (enviado pelo jogador)`** (`2:1367`) | `"Compromisso familiar — em análise"` (`2:1368`) | `#374151` (`opacity: 1`) |
| **`Indisponível (Injustificada)`** | Badge mestre `71:181` *(sem linha dedicada de exemplo em `D1`/`M4`)* | **`Motivo / Observação`** *(mesma convenção de `Justificada`)* | Motivo informado e/ou observação disciplinar/suspensão do staff | `#374151` (`opacity: 1`) |
| **`Lesionado`** | `Lucas Mendes` (`D1` `2:1318` → `ColContext` `2:1332`; `M4` `2:2035` → `ColObservacao` `2:2050`) | **`Observação / Retorno`** (`2:1333` / `2:2051`) | `"Retorno: 05/12/2026 • Entorse no tornozelo"` (`2:1334` / `2:2052`) — prefixo `Retorno: DD/MM/AAAA` + separador ` • ` + observação | **`#991B1B`** (`opacity: 1`) |
| **`Disponível`** | `Gabriel Silva` (`D1` `2:1282` → `2:1298`; `M4` `2:1997` → `2:2014`) | **`Observação / Retorno`** (`2:1299` / `2:2015`) | `"Apto para jogo"` (`2:1300` / `2:2016`) | `#374151` (`opacity: 1`) |
| **`Reformado`** | `Bruno Rocha` (`D1` `2:1386` → `2:1400`) | **`Observação / Retorno`** (`2:1401`) | `"Histórico do elenco (2024–2025)"` (`2:1402`) | `#374151` (`opacity: 1`) |

**Regras de composição de conteúdo na célula `ColContext` / `ColObservacao` (handoff `apps/web`)**:
1. **Apenas motivo do jogador** (`unavailabilityReason` preenchido, `note` vazio): micro-rótulo `"Motivo (enviado pelo jogador)"` (quando o status ainda aguarda classificação do staff) ou `"Motivo / Observação"` (quando classificado) + texto direto do motivo (`#374151`, sem aspas).
2. **Apenas observação do staff** (`note` preenchido, sem `unavailabilityReason`): micro-rótulo `"Observação / Retorno"` (ou `"Motivo / Observação"` em `Indisponível`) + texto direto da observação (`#374151`).
3. **Motivo do jogador + observação do staff simultâneos** *(cenário combinado não instanciado separadamente nos mocks estáticos de `D1`/`M4`)*: manter o mesmo bloco `ColContext` (`gap: 4px` desktop / `2px` mobile) exibindo primeiro `"Motivo (enviado pelo jogador)"` + valor do motivo e, logo abaixo (`margin-top: 6px`), `"Observação do staff"` (`11px #6B7280`) + valor da observação (`14px` D1 / `13px` M4 `#374151`) — ou separados por ` • ` quando exibidos numa única linha compacta, nunca ocultando o motivo do jogador.
4. **`Lesionado` com data prevista de retorno**: micro-rótulo `"Observação / Retorno"` + `"Retorno: DD/MM/AAAA"` (ou `"Retorno: DD/MM/AAAA • <observação>"` quando houver nota) em `#991B1B`.
5. **Vazio** (nenhum motivo, observação ou retorno): micro-rótulo `"Observação / Retorno"` + `"—"` em `#6B7280` (ou ocultar o bloco `ColObservacao` no mobile se desejado para economizar altura).

### 3. Layout do Cartão Mobile (`M4` — `2:1977`)

O frame `M4` mede `390×1124` (antes `390×844`). A lista, com a pílula de posição do Gabriel na linha de baixo das metas, passava da área útil e o cartão do Thiago ficava cortado pelo `clip` do aparelho. A altura nova cabe o cartão inteiro, inclusive `Indisponível (Justificada)` e o botão. O `clip` do frame do aparelho continua ligado. O `clip` da fileira da badge e do cartão fica desligado.

- **Lista `StaffRowCards` (`2:1996`)**: `width: 354px`, `layout: VERTICAL`, `gap: 10px`, altura hug `824` (dentro de `ContentArea` `2:1985` `390×724` em fill, `padding: 14px 18px`, `clip` desligado).
- **Container `RowCard` (`2:1997`, `2:2017`, `2:2035`, `2:2053`)**:
  - Dimensão: `width: 354px`, altura automática (`205px` em `Gabriel Silva` `2:1997` com badge na linha do nome; `243px` em `Thiago Almeida` `2:2053` com badge longo em linha própria). O badge longo passou de `26px` para `32px` e o cartão cresceu `6px` (`237` → `243`). `Rafael Costa` (`2:2017`) e `Lucas Mendes` (`2:2035`) medem `147px`.
  - Layout: `VERTICAL`, `gap: 10px`, `padding: 14px 16px`, `align: flex-start`.
  - Superfície: `background: #FFFFFF` (`opacity: 1`), `border-radius: 13px`, `box-shadow: 0 2px 4px rgba(15, 23, 42, 0.06)`.
- **Ordem vertical exata dentro do cartão mobile (`M4`)**:
  1. **`TopRow` (`2:1998`, `2:2036`, `2:2054` — `322×35px`, `HORIZONTAL`, `SPACE_BETWEEN`, `CENTER`)**:
     - Esquerda: `ColJogador` (`VERTICAL`, `gap: 2px`): `"Jogador"` (`11px Regular #6B7280`) + Nome (`15px Bold #111827`).
     - Direita *(badges curtos)*: instância de `Badge/RosterStatus` (`670:667` e `680:670` `Disponível`; `682:686` `Lesionado`). A pílula tem `32px` de altura. A `TopRow` **permanece `35px`**: o badge cabe na linha.
  2. **`StatusBadgeRow` (`71:299` em `Thiago Almeida` `2:2053` — `HORIZONTAL`, `wrap` ligado, `gap` `8/8`, hug `205×32`, `clip` desligado, logo abaixo de `TopRow`)**:
     - Para badges longos de indisponibilidade (`Indisponível (Justificada)`, `Indisponível (Injustificada)`), o `Badge/RosterStatus` (`71:300`, instância do mestre, `h: 32px`) ocupa sua própria linha logo abaixo do nome para evitar compressão ou quebra do título. O texto inteiro fica visível. A badge continua hug. A pendente agora é curta (`Indisponível` + relógio, hug `141×32`) e não entra nessa lista.
  3. **`MetaColumns` (`2:2004` no Gabriel com `wrap` ligado, fill `322`, `gap` `8/8`, `clip` desligado; `2:2042` e `2:2060` seguem `322px`, `HORIZONTAL`, `gap: 8px`)**:
     - Esquerda `ColUnidade` (`140px`, `VERTICAL`, `gap: 2px`): `"Unidade"` (`11px #6B7280`) + valor (`13px Regular #374151`).
     - Direita `ColPosicoes` do Gabriel (`2:2008`, largura fixa `322`, `VERTICAL`, `gap: 2px`, `clip` desligado): a largura força a coluna para a linha de baixo da meta, em vez de espremer a pílula ao lado da unidade. `"Posições"` (`11px #6B7280`) + `PosRow` `2:2010` (`HORIZONTAL`, `wrap` ligado, `gap` `8`, hug `294×32`, `clip` desligado). A pílula pendente `688:678` (`Badge/PositionPill` `Status=Pendente`) é o primeiro filho, à esquerda de `WR, KR`, na mesma fileira, sem sobrepor as siglas. O rótulo é `CB` mais o relógio, hug `75×32`. A quebra da fileira permanece.
  4. **`ColObservacao` (`2:2014`, `2:2050`, `2:2068` — `322px`, `VERTICAL`, `gap: 2px`)**:
     - Micro-rótulo (`11px Regular #6B7280`: `"Motivo / Observação"`, `"Motivo (enviado pelo jogador)"` ou `"Observação / Retorno"`).
     - Texto (`13px Regular`, `textAutoResize: HEIGHT` — largura total `322px` com quebra livre sem truncamento; `#374151` ou `#991B1B` para `Lesionado`).
  5. **`Button: Alterar status` (`71:302`, `71:304` — `322×44px`, full-width)**:
     - Instância de `Button / Variant=Secondary` (`19:422`), `pad: 12px 24px`, `r: 12px`, `1px solid #E3E7EC`, `#FFFFFF`, texto `#0F2D52` `14px Bold`, `box-shadow: 0 3px 1px rgba(0, 0, 0, 0.15)`.
     - **Auditoria do mock estático (`M4`)**: no frame `M4`, apenas 2 dos 4 cartões receberam a instância do botão (`Gabriel Silva` `2:1997` → `71:304` e `Thiago Almeida` `2:2053` → `71:302`). Com o frame em `1124` de altura, o botão do Thiago cabe dentro do aparelho. `Rafael Costa` (`2:2017`) e `Lucas Mendes` (`2:2035`) ficaram sem o botão no mock estático. No app web (`apps/web`), **todos** os cartões mobile devem renderizar o botão full-width `"Alterar status"` (`min-height: 44px`).

### 4. Tokens Exatos de `Badge/RosterStatus` (`19:518`) e `Card/RosterRow` (`19:648`)

As 7 variantes compartilham a mesma caixa. Texto `Oxygen Regular 16px`, `line-height: 24px`, num tom escuro da mesma família do preenchimento, sem glifo. Padding `4px 16px`, `radius: 16px`, altura `32px`, sem borda, `clip content` desligado. Sombra dupla: `0 4px 6px -1px rgba(0, 0, 0, 0.1)` e `0 2px 4px -2px rgba(0, 0, 0, 0.1)`. `#E7EAEE` é só o fundo de `Reformado`. As pílulas cinza de tabela (`radius: 18px`, padding `2px 6px`, sem sombra) não são este componente. Só `IndisponivelPendente` tem ícone.

| Variante (`Badge/RosterStatus` `19:518`) | Node ID (Mestre) | Rótulo exato | Fundo | Texto |
| :--- | :---: | :--- | :---: | :---: |
| `Status=Disponivel` | `19:510` | `Disponível` | `#DCFCE7` | `#065F46` |
| `Status=Indisponivel` *(genérico)* | `19:512` | `Indisponível` | `#FFF085` | `#92400E` |
| `Status=IndisponivelJustificada` | `71:179` | `Indisponível (Justificada)` | `#FFF085` | `#92400E` |
| `Status=IndisponivelInjustificada` | `71:181` | `Indisponível (Injustificada)` | `#FFEDD5` | `#9A3412` |
| `Status=IndisponivelPendente` | `71:183` | `Indisponível` + Lucide `clock` `16×16` traço `1.5` | `#DBEAFE` | `#1E40AF` |
| `Status=Lesionado` | `19:514` | `Lesionado` | `#FEE2E2` | `#B91C1C` |
| `Status=Reformado` | `19:516` | `Reformado` | `#E7EAEE` | `#4B5563` |

Instâncias do mestre herdam caixa, fundo e texto. No painel da instância a seção Effects não lista as duas sombras (`71:272` conferido: `205×32`, padding `16/4`, `radius: 16`, fundo `#FFF085`, texto `#92400E`). As sombras ficam no mestre. Não duplicar o efeito na instância.

As pílulas de status da lista `D1`/`M4` e do perfil `M1` são instâncias de `Badge/RosterStatus`. O frame solto `StatusPill` `2:2685` em `M1` foi removido. Instâncias vivas:

- `M1`: `684:687` `Status=Disponivel`, depois do título `Dados no elenco` em `Section1Header` `2:2683`.
- `D1`: `654:679`, `662:665` e `666:666` `Disponivel`; `674:683` `Lesionado`; `71:272` `IndisponivelJustificada`; `71:276` `IndisponivelPendente`; `676:684` `Reformado`.
- `M4`: `670:667` e `680:670` `Disponivel`; `682:686` `Lesionado`; `71:300` `IndisponivelJustificada`.

`Badge/Unit`, `Badge/PositionPill` e `Avatar` usam o mesmo chrome de sombra. `Unit` (`19:527`): `OFENSIVA` `#0369A1` sobre `#E0F2FE`, `DEFESA` `#B91C1C` sobre `#FEE2E2`, `SPECIAL TEAMS` `#7C3AED` sobre `#F3E8FF`. `PositionPill` (`19:534`): `✓ WR — Aprovada` `#065F46` sobre `#D3F8E4` (sem relógio), `CB` + Lucide `clock` `#92400E` sobre `#FEF3C7` (hug `75×32`, ícone absoluto `X=43` `Y=8`). `Avatar` (`19:537`) continua `36×36` circular, `#E0ECFF` / `#0F2D52`, com a sombra. A instância de unidade dentro de `Card/RosterRow` (`19:632` no desktop, `19:645` no mobile) herda essa pílula. As colunas `19:630` e `19:644` ficam com `clip content` desligado para a sombra aparecer. A lista operacional continua com unidade em texto corrido. A pílula de posição pendente da lista também é instância: `D1` `624:668` e `M4` `688:678`, ambas `Status=Pendente`. Em `M4` ela é o primeiro filho de `PosRow` `2:2010` e fica à esquerda de `WR, KR`, na mesma fileira com quebra, sem sobrepor as siglas. O selo `NOVO` e as pílulas de contagem `45 jogadores` não mudam.

**Quebra das badges (lista e perfil)**: a fileira que contém as badges usa auto layout horizontal com `wrap`. No mobile as pílulas podem ir para a linha de baixo. No desktop só quebram se não couberem na largura útil. `gap` mínimo de `8px` entre badges. `clip content` desligado na fileira e no cartão. A badge continua hug, com o texto inteiro visível, sem ellipsis e sem reduzir a fonte. `M5` `2:2084` é o estado vazio/erro e não tem badge. Os 12 frames de `Elenco — Alterar status` mostram a badge já salva inteira (`Disponível`, `Lesionado`, `Indisponível (Justificada)` ou `Indisponível` + relógio). A pendente aparece em `D6-erro-validacao` `116:525` e `M6-erro-validacao` `116:590` e herda o mestre. Os outros frames não ganham relógio. A quebra já ajustada não foi desfeita. Os avatares de `32×32` do shell também não. No perfil, `D2` usa `690:679` (`Aprovada`) e `690:682` (`Pendente`), nessa ordem, em `CurrentPositionsStatus` `2:1473`. `M2` usa `696:681` (`Aprovada`) e `696:684` (`Pendente`), nessa ordem, em `ValidationPills` `2:2762`. Os frames soltos `PillWR` `2:2763` e `PillCB` `2:2765` foram removidos.

As linhas desktop sem pílula de posição (`2:1301`, `2:1318`, `2:1369`, `2:1386`) continuam `1124×76`. A linha do Gabriel (`2:1282`) passou a `1124×136` porque a coluna de posições quebra para a linha de baixo. A linha do Mateus (`2:1352`) continua `1124×76`: a coluna de status fica em hug, com wrap, e o nome ficou ao lado, inteiro. A badge pendente `71:276` herda o mestre e mede hug `141×32`. O botão `44px` com padding `16px` define a altura das linhas de uma só faixa (`16+44+16=76`); o badge de `32px` cabe.

> **Regra de precedência (`apps/web`)**: implementar `Badge/RosterStatus` (`19:518`) com esta caixa nas 7 variantes, sem borda e sem glifo, exceto o Lucide `clock` da variante pendente. A lista e as instâncias da subpágina Alterar status usam a mesma medida. Os PNGs já exportados não foram reexportados e não mostram este estilo.

- **`Card/RosterRow` (`19:648`)**: componente base compacto (`Layout=Desktop` `19:624`: `620×72px` fixos, `pad: 16px 20px`, `gap: 24px`, `r: 13px`, `#FFFFFF`, `1px solid #E5E7EB`; `Layout=Mobile` `19:637`: largura fixa `354px`, altura hug `112px`, `pad: 16px`, `gap: 12px`) contendo os 4 slots fundamentais (`Badge/RosterStatus`, `Jogador`, `Unidade`, `Posições`). As telas operacionais `D1` (`2:1224`) e `M4` (`2:1977`) estendem essa base com a célula `ColContext` / `ColObservacao` e o botão `Alterar status`. A lista e o cartão da subpágina não foram redesenhados.

### 5. Referências Visuais Exportadas (PNGs `@1x` e `@2x`)

Arquivos exportados diretamente do Figma (sem edição do canvas) em `/Users/andre.figueiredo/.gemini/antigravity-cli/brain/96415552-c737-4e2b-8b21-5f947a29225e/figma/`:
- `D1-elenco.png` / `D1-elenco@2x.png` (`2:1224` — tela desktop inteira)
- `M4-elenco.png` / `M4-elenco@2x.png` (`2:1977` — tela mobile inteira)
- `D1-sidebar.png` / `D1-sidebar@2x.png` (`2:1225` — Sidebar desktop Staff)
- `D1-header-filtros.png` / `D1-header-filtros@2x.png` (`2:1264` + `2:1266` — cabeçalho, busca, filtros e pílula Total desktop)
- `M4-topbar-filtros.png` / `M4-topbar-filtros@2x.png` (`2:1978` + `2:1986` + `2:1990` + `2:1993` — TopBar, título + pílula, busca e 3 filtros mobile)
- `D1-row-justificada.png` / `D1-row-justificada@2x.png` (`2:1335` — Thiago Almeida)
- `D1-row-pendente.png` / `D1-row-pendente@2x.png` (`2:1352` — Mateus Ferreira)
- `D1-row-lesionado.png` / `D1-row-lesionado@2x.png` (`2:1318` — Lucas Mendes)
- `M4-row-justificada.png` / `M4-row-justificada@2x.png` (`2:2053` — Thiago Almeida)

---

## Spec pixel-perfect da tela inteira e do shell (D1/M4)

Extraída ao vivo da sessão do Figma **`Navs Playbook`** (`6Ix8cUX0Xaj2Q44w7A1YQC`, página `0:1`) em `2026-12-03` em modo estritamente somente leitura, cobrindo o canvas completo da tela **Elenco** (`D1` `2:1224` e `M4` `2:1977`) e a auditoria cross-frame do **AppShell compartilhado** (`D1` `2:1224`, `D2` `2:1403`, `D3` `26:369`, `M1` `2:2670`, `M2` `2:2729`, `M3` `26:521`, `M4` `2:1977`).

### 1. Canvas, Cabeçalho, Busca, Filtros e Pílula `Total` (`D1` e `M4`)

- **Fundo da página (canvas)**: `#EEF1F4` (`opacity: 1`) tanto em `D1` (`1440×960`) quanto em `M4` (`390×844`).
- **Desktop (`D1` — `ContentArea` `2:1263`, `1220×960` à direita da Sidebar `220px`)**:
  - Padding: `40px 48px` (`top: 40px, right: 48px, bottom: 40px, left: 48px`), `layout: VERTICAL`, `gap: 24px`, largura útil `1124px`.
  - Ritmo vertical exato: `TitleBar` (`y: 40..80`, `h: 40px`) → **`24px`** → `SearchAndFilterBar` (`y: 104..148`, `h: 44px`) → **`24px`** → `RosterRowCards` (`y: 172+`, `gap: 12px` entre Row-Cards).
- **Mobile (`M4` — `ContentArea` `2:1985`, `390×724` entre `MobileTopbar` `56px` e `BottomNav` `64px`)**:
  - Padding: `14px 18px` (`top: 14px, right: 18px, bottom: 14px, left: 18px`), `layout: VERTICAL`, `gap: 14px`, largura útil `354px`.
  - Ritmo vertical exato: `MobileTopbar` (`0..56`) → `padTop: 14px` → `TitleRow` (`y: 70..105`, `h: 35px`) → **`14px`** → `SearchInput` (`y: 119..163`, `h: 44px`) → **`14px`** → `InlineFilters` (`y: 177..221`, `h: 44px`) → **`14px`** → `StaffRowCards` (`y: 235+`, `gap: 10px` entre cartões).

| Elemento | Desktop `D1` (`2:1224`) — Node ID, Geometria & Tokens | Mobile `M4` (`2:1977`) — Node ID, Geometria & Tokens |
| :--- | :--- | :--- |
| **Container de Título** | `TitleBar` (`2:1264`): `1124×40`, `@48,40`, `HORIZONTAL`, `SPACE_BETWEEN`, `CENTER`. Contém **apenas** `"Elenco"` (`2:1265`, `99×40`, `Oxygen Bold 32px`, `lh: auto`, `ls: -2%`, `#111827`). **Sem** subtítulo, **sem** cards de resumo e **sem** botão primário. | `TitleRow` (`2:1986`): `354×35`, `@18,14`, `HORIZONTAL`, `SPACE_BETWEEN`, `CENTER`. Esquerda: `"Elenco"` (`2:1987`, `87×35`, `Oxygen Bold 28px`, `lh: auto`, `ls: -1.5%`, `#111827`). Direita: pílula `"45 jogadores"` (`2:1988`). |
| **Barra de Busca (`SearchInput`)** | `2:1267` dentro de `SearchAndFilterBar` (`2:1266`, `1124×44`, `gap: 12px`, `SPACE_BETWEEN`): `310×44`, `r: 13px`, fundo `#FFFFFF`, borda `1px solid #D1D5DB`, `pad: 10px 16px`, `SPACE_BETWEEN`, `CENTER`. Placeholder `"Pesquisar por nome ou posição..."` (`2:1268`, `Oxygen Regular 15px`, `#6B7280`) + lupa `"⌕"` à direita (`2:1269`, `11×20`, `Oxygen Bold 16px`, `#6B7280`). | `2:1990` (`@18,63`): `354×44` (full-width), `r: 13px`, fundo `#FFFFFF`, borda `1px solid #D1D5DB`, `pad: 10px 14px`, `SPACE_BETWEEN`, `CENTER`. Placeholder `"Pesquisar por nome ou posição..."` (`2:1991`, `Oxygen Regular 15px` — usar `16px` no web mobile para evitar auto-zoom no iOS, `#6B7280`) + lupa `"⌕"` à direita (`2:1992`, `Oxygen Bold 16px`, `#6B7280`). |
| **Grupo de Filtros (`InlineFilters`)** | `2:1270` (`608×44`, `@516,0` dentro da barra): `HORIZONTAL`, `gap: 10px`, `align: CENTER`, `justify: MIN`. Contém 3 `Input/FilterSelect` (`19:472`) + `TotalCount` (`2:1277`). | `2:1993` (`354×44`, `@18,121`): `HORIZONTAL`, `gap: 6px`, `SPACE_BETWEEN`, `CENTER`. Contém 3 `Input/FilterSelect` (`118×44` cada no mock estático; no web usar `grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px;` para preservar o respiro de `6px`). |
| **Filtro 1 — Unidade** | `FilterUnidade` (`71:251`, `155×44`, `r: 12px`, `#FFFFFF`, `1px solid #D1D5DB`, `pad: 10px 12px 10px 16px`, `gap: 8px`): `"Unidade:"` (`#6B7280`) + `"Todas"` (`#374151`), `Oxygen Regular 14px`, `ChevronDown` `14×14` `#6B7280` (`stroke-width: 1.25px` em `viewBox 0 0 20 20`, `0.875px` escalado). | `FilterUnidade` (`71:284`, `118×44`, `r: 12px`, `#FFFFFF`, `1px solid #D1D5DB`, `pad: 10px 8px 10px 10px`, `gap: 4px`): `"Unid.:"` (`#6B7280`) + `"Todas"` (`#374151`), `Oxygen Regular 14px`, `ChevronDown` `14×14` `#6B7280`. |
| **Filtro 2 — Posição** | `FilterPosicao` (`71:256`, `150×44`, mesma geometria): `"Posição:"` (`#6B7280`) + `"Todas"` (`#374151`) + `ChevronDown` `14×14`. | `FilterPosicao` (`71:289`, `118×44`, mesma geometria): `"Pos.:"` (`#6B7280`) + `"Todas"` (`#374151`) + `ChevronDown` `14×14`. |
| **Filtro 3 — Status** | `FilterStatus` (`71:261`, `143×44`, mesma geometria): `"Status:"` (`#6B7280`) + `"Todos"` (`#374151`) + `ChevronDown` `14×14`. | `FilterStatus` (`71:294`, `118×44`, mesma geometria): `"Status:"` (`#6B7280`) + `"Todos"` (`#374151`) + `ChevronDown` `14×14`. |
| **Contador (`TotalCount` / Pílula)** | `TotalCount` (`2:1277`, `130×23`, `@478,11`, `HORIZONTAL`, `gap: 6px`, `CENTER`): texto `"Total"` (`2:1278`, `Oxygen Regular 13px`, `#6B7280`) + `Pill: 45 jogadores` (`2:1279`, `94×23`, `r: 999px`, `pad: 4px 10px`, fundo `#E0ECFF`, sem borda, texto `2:1280` `Oxygen Bold 12px`, `#0F2D52`). | Apenas `Pill: 45 jogadores` (`2:1988`, `88×20`, `@266,8` dentro de `TitleRow`, **sem** prefixo `"Total"`): `r: 999px`, `pad: 3px 10px`, fundo `#E0ECFF`, sem borda, texto `2:1989` `Oxygen Bold 11px`, `#0F2D52`. |

- **Significado funcional da pílula `Total · 45 jogadores`**: exibe a **quantidade de jogadores que correspondem à visão atual da lista (`filteredPlayers.length`)**, formatada em singular/plural (`1 jogador` / `45 jogadores`, com `tabular-nums`). Quando todos os filtros estão em `Todas`/`Todos` e a busca está vazia, reflete o total do elenco; ao combinar busca ou filtros (`Unidade`, `Posição`, `Status`), atualiza imediatamente para o total filtrado (ex.: `0 jogadores` no estado vazio) com anúncio acessível `aria-live="polite"`.

### 2. Shell Compartilhado — Sidebar Desktop (`D1`, `D2`, `D3`)

Inspecionada em `D1` (`2:1225`), `D2` (`2:1404`) e `D3` (`26:370`):
- **Container `Sidebar` (`220×960`)**: fundo `#F5F7F9`, sem borda (`strokes: []`), sombra direita `box-shadow: 2px 0 8px rgba(15, 23, 42, 0.07)`, `layout: VERTICAL`, `justify-content: space-between`, `gap: 24px`, `padding: 28px 18px`. *(Nota de transição em `/perfil`: conforme `FIGMA-REFERENCE.md §5.3`, ao entrar em `/perfil` no desktop o trilho principal colapsa para `~75px` somente ícone em `500ms` perdendo a sombra enquanto o `AccountSubSidebar` assume a sombra lateral.)*
- **`TopNavigation` (`2:1226`, `184×467`, `VERTICAL`, `gap: 24px`)**:
  - **`Brand` (`2:1227`, `184×32`, `HORIZONTAL`, `gap: 10px`, `pad: 0 6px`, `CENTER`)**: `NavigatorsMark` (`2:1228`, `32×32`, `r: 9px`, `#0F2D52`, `"N"` `2:1229` `Oxygen Bold 16px #FFFFFF`) + `"Navigators"` (`2:1230`, `Oxygen Bold 18px`, `ls: -1%`, `#0F2D52`).
  - **Grupos de navegação** (`Group: CAMPO` `2:1231`, `Group: TIME` `2:1243` [exclusivo staff], `Group: CONTA` `2:1249`; cada grupo `VERTICAL`, `gap: 6px`):
    - `GroupHeader` (`184×21`, `VERTICAL`, `gap: 6px`, `pad: 0 10px`): título uppercase `Oxygen Bold 11px`, `ls: 4%`, `#6B7280` + `Divider` (`164×1px`, fundo `#E5E9EC`).
    - `NavItem` (`184×44px`, `r: 13px`, `HORIZONTAL`, `gap: 8px`, `pad: 10px 14px`, `CENTER`): ícone Lucide `20×20` (`stroke-width: 1.5px`) + rótulo `Oxygen 14px`.
      - **Inativo** (`Home` `2:1235`, `Evento` `2:1237`, `Playbook` `2:1239`, `Jogo` `2:1241`, `Perfil` `2:1253`): fundo transparente, ícone `#374151`, texto `Oxygen Regular 14px #374151`.
      - **Ativo** (`Elenco` `2:1247`): fundo `#0F2D52`, ícone `#FFFFFF`, texto `Oxygen Bold 14px #FFFFFF`.
- **`UserFooter` (`2:1257`, `184×52`, `r: 13px`, `HORIZONTAL`, `SPACE_BETWEEN`, `CENTER`, `gap: 10px`, `pad: 10px 12px`)**:
  - `Avatar` (`2:1258`, `32×32`, `r: 99px`, fundo `#E0ECFF`, iniciais `"MV"` `2:1259` `Oxygen Bold 12px #0F2D52`).
  - `UserText` (`2:1260`, `VERTICAL`, `gap: 1px`): nome `"Marcos Viana"` (`2:1261`, `Oxygen Bold 13px #111827`) + papel `"Head Coach"` (`2:1262`, `Oxygen Regular 12px #6B7280`).
  - `ChevronIndicator` (`2:2424`, `"▸"`, `Oxygen Bold 14px #0F2D52`): presente em `D1`, ausente em `D2` (`2:1430`) e `D3` (`26:411`).
- **Auditoria cross-frame (`D1`, `D2`, `D3`)**: largura (`220px`), fundo (`#F5F7F9`), padding (`28px 18px`), sombra (`2px 0 8px rgba(15,23,42,0.07)`), tipografia e itens são **100% consistentes**; a única divergência é o glifo `"▸"` no `UserFooter` de `D1` (omitido em `D2`/`D3` quando o usuário já está em Perfil).

### 3. Shell Compartilhado — TopBar Mobile (`M4` vs `M1`/`M2` vs `M3`) e BottomNav Mobile (`M1`–`M4`)

- **`MobileTopbar` em `M4` (`2:1978` — Elenco)**: `390×56px`, fundo `#F5F7F9`, sem borda (`strokes: []`), sem sombra (`effects: []`), `pad: 12px 20px`, `HORIZONTAL`, `SPACE_BETWEEN`, `CENTER`.
  - Esquerda `Brand` (`2:1979`, `118×28`, `gap: 8px`): `NavigatorsMark` (`2:1980`, `28×28`, `r: 8px`, `#0F2D52`, `"N"` `Oxygen Bold 14px #FFFFFF`) + `"Navigators"` (`2:1982`, `Oxygen Bold 16px`, `ls: -1%`, `#0F2D52`).
  - Direita `Avatar` (`2:1983`, `32×32`, `r: 99px`, fundo `#E0ECFF`, iniciais `"GS"` `Oxygen Bold 12px #0F2D52`).
- **Auditoria cross-frame da TopBar Mobile (divergência explícita encontrada)**:
  | Frame / Tela | Node ID | Altura & Padding | Borda / Sombra | Esquerda | Direita |
  | :--- | :---: | :--- | :--- | :--- | :--- |
  | **`M4` (Elenco)** | `2:1978` (`FRAME`) | `390×56px`, `pad: 12px 20px` | Sem borda, sem sombra | `Brand` (`28×28` mark + `"Navigators"` `16px Bold`) | **`Avatar`** (`32×32`, `#E0ECFF` / `#0F2D52`) |
  | **`M1` / `M2` (Meu Perfil)** | `2:2671` / `2:2730` (`FRAME`) | `390×64px`, `pad: 14px 20px` | Sem borda, sombra `0 2px 6px rgba(15,23,42,0.08)` | `Brand` (`30×30` mark + `"Navigators"`) | **`MenuToggleBtn (☰)`** (`44×44`) — abre `M2-Menu` |
  | **`M3` (Aparência)** | `26:522` (`INSTANCE` de `Nav/MobileTopbar` `19:580`) | `390×64px`, `pad: 10px 12px 10px 16px` | Borda `1px solid #E5E7EB`, sem sombra | `NavigatorsMark` `30×30` + título contextual `"Aparência"` | **`MenuToggleBtn`** (`44×44`) — abre `M2-Menu` |
  - **Qual prevalece no `AppShell`**: manter uma única superfície `#F5F7F9` consistente (`56px` em `M4` ou `64px` unificado com sombra leve `0 2px 6px rgba(15,23,42,0.08)` / `1px #E5E7EB`), alternando apenas o **slot direito por contexto de rota**: nas telas operacionais (`Home`, `Evento`, `Playbook`, `Jogo`, `Elenco` — `M4`), exibir **`Brand` (`Navigators`) + `Avatar` (`32×32`)**; nas sub-rotas de **`/perfil/*` (`M1`/`M2`/`M3`)**, exibir o **`MenuToggleBtn (☰)` (`44×44`)** para abrir o menu lateral/drawer de conta (`M2-Menu`).
- **`BottomNav` Mobile (`M1` `19:111`, `M2` `19:137`, `M3` `26:593`, `M4` `2:2071`) — 100% consistente nos 4 frames**:
  - Container: `390×64px` (`+ env(safe-area-inset-bottom)` no web), fundo `#F5F7F9`, sem borda (`strokes: []`), sombra superior `box-shadow: 0 -2px 8px rgba(15, 23, 42, 0.07)`, `pad: 8px 10px 12px 10px`, `gap: 4px`, `HORIZONTAL`, `align: CENTER`.
  - Abas (`NavTab`): **somente ícone (`0` nós de texto)**, Lucide `24×24` (`stroke-width: 1.8px`), `h: 44px`, `r: 13px`, `pad: 8px 6px`, largura `71px` (Jogador, 5 abas) ou `58px` (Staff, 6 abas).
  - Estados: **Ativa** (`NavTab: Elenco` `2:2080`): fundo `#0F2D52`, ícone `#FFFFFF`; **Inativa**: fundo transparente, ícone `#374151`. Nome acessível obrigatório via `aria-label` / `sr-only`.
