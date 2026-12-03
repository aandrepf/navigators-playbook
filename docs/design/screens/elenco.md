# Tela 5: Elenco — Exclusiva do Staff (`docs/design/screens/elenco.md`)

## 1. Objetivo

Oferecer ao **staff** o controle completo e atualizado do **elenco** do time: filtrar jogadores por **unidade**, **posição** e **status do elenco** (`disponivel`, `indisponivel`, `lesionado`, `reformado`), alterar o status do elenco de qualquer jogador com **observação** e **data prevista de retorno** (quando `lesionado`), acompanhar a taxa de comparecimento em treinos, pré-cadastrar jogadores que ainda não criaram conta no app e — exclusivamente para o **head coach** — aprovar ou recusar cadastros de staff **pendentes**, conceder cumulativamente o subpapel de **coordenador de special teams** e remover o papel de staff.

> **Regra de navegação do spec**: A aba **Elenco** não aparece na barra de navegação para o papel **jogador** e é a **única** porta de entrada para a lista de companheiros — a consulta somente leitura que existia no **Perfil** (e no resumo da tela **Jogo**) foi **removida por completo** em 2026-12-01, sem link de substituição. Consequência registrada em `OPEN-QUESTIONS.md` (OQ-01): as histórias `13` e `14` deixam de ter superfície para o jogador.

Histórias do spec atendidas: `8`, `9`, `10`, `13`, `14`, `15`, `16`, `17`, `18`, `19`, `56`, `71`, `75`, `76`, `77`.

---

## 2. Hierarquia Visual e Layout

### Mobile (`320px–767px`) — Footer Somente Ícone (Staff • 6 abas)

> O rodapé mobile (`M4`/`M5`) exibe **somente o ícone** (`24×24`, Lucide) de cada destino (Home, Evento, Playbook, Jogo, Elenco, Perfil), sem rótulo visível, mantendo alvo `>= 44×44px` (`58×44` no Figma), nome acessível via `aria-label`/`sr-only` e **Elenco** (`users`) destacado em pílula `#0F2D52` com ícone branco.
1. **Cabeçalho e Resumo Rápido do Elenco**:
   - Contadores numéricos por **status do elenco**: `38 Disponíveis • 3 Lesionados • 2 Indisponíveis • 2 Reformados`.
   - Botão primário `"+ Registrar jogador no elenco"` (pré-cadastro pelo staff antes de o jogador entrar no app — história 77).
2. **Bloco Prioritário — Cadastros de Staff Pendentes e Gestão de Subpapéis (Exclusivo Head Coach)**:
   - Sempre que houver solicitações com estado `pendente` (ADR-0005), exibe cartão destacado no topo:
     - Nome, e-mail verificado, subpapel solicitado (ex.: `Coordenador Defensivo`) e data da solicitação.
     - Botões de `44px` de altura: `✓ Aprovar acesso staff` e `✕ Recusar solicitação` (histórias 9, 76).
   - Seção expansível `"Membros do Staff Ativos"`:
     - Lista cada membro do staff com seu subpapel atual, botão/toggle `"+ Conceder Coordenador de Special Teams (aditivo)"` (história 10) e ação secundária `"Remover papel de staff"` com confirmação (história 75).
3. **Barra de Busca e Filtros Combináveis do Elenco (História 18)**:
   - Busca textual por nome do jogador (`Input/Search` `19:465`, `h=44px`, `radius=12px`, `#FFFFFF`, `1px #D1D5DB`).
   - Filtros dropdown básicos (`Input/Dropdown` `54:667` / `Input/FilterSelect` `19:472`, padrão InvoiceXpress `"Opções"`, `h=44px`, `radius=12px`, chevron `14×14` com rotação `180°` em `100ms`, popover `4px` abaixo com `Input/DropdownItem` `54:638` destacando hover/selecionado em `var(--club-primary)`/`#FFFFFF`, navegação completa por teclado e `role="combobox"`/`role="listbox"`/`role="option"`):
     - **Unidade** (`FilterUnidade` — `71:251` em `D1`, `71:284` em `M4`): `Todas`, `Ofensiva`, `Defesa`, `Special teams`.
     - **Posição** (`FilterPosicao` — `71:256` em `D1`, `71:289` em `M4`): filtro dropdown dedicado (`Todas`, `QB`, `RB`, `FB`, `WR`, `TE`, `OL`, `DL`, `LB`, `CB`, `S`, `K`, `P`, `LS`, `KR/PR`, `Gunner`).
     - **Status do elenco** (`FilterStatus` — `71:261` em `D1`, `71:294` em `M4`): `Todos`, `Disponível`, `Indisponível (Todos)`, `Indisponível (Justificada)`, `Indisponível (Injustificada)`, `Indisponível (Aguardando análise)`, `Lesionado`, `Reformado`.
4. **Lista de Cartões de Jogador do Elenco**:
   - Cada cartão exibe:
     - Nome do jogador (e selo `"Pré-cadastrado — aguardando entrar no app"` se ainda não concluiu cadastro — história 77).
     - Emblemas de **Unidade(s)** e todas as suas **Posições** (`WR / KR`).
     - Emblema de **Status do elenco** (`Badge/RosterStatus` `19:518`) com ícone + cor + borda + texto:
       - `✓ Disponível` (`19:510`)
       - `! Indisponível (Justificada)` (`71:179`, `#FEF3C7` / `#D97706`) — exibe o **motivo informado pelo jogador** e/ou **observação** do staff (ex.: `"Viagem a trabalho até 20/12"` — história 16)
       - `! Indisponível (Injustificada)` (`71:181`, `#FFEDD5` / `#C2410C`) — usada também para suspensão disciplinar com observação (sem criar um 5º status)
       - `! Indisponível (Aguardando análise)` (`71:183`, `#EFF6FF` / borda tracejada `#2563EB`) — quando o jogador enviou indisponibilidade pelo Perfil e aguarda classificação do staff
       - `+ Lesionado` (`19:514`) — exibe a **data prevista de retorno** (ex.: `"Retorno previsto: 05/12/2026"`) e a observação (história 17)
       - `— Reformado` (`19:516`)
     - **Taxa de comparecimento** acumulada nos treinos (`92% de presença — 11/12 treinos` — história 56).
     - Botão secundário **`"Alterar status"`** (`min-height: 44px`, estilo InvoiceXpress `Button Secondary`) abrindo `Dialog/EditRosterStatus` (`71:198`).
5. **Diálogo de Edição de Status do Elenco (`Dialog/EditRosterStatus` — `71:198`)**:
   - Cabeçalho com título `"Alterar status do elenco"` e identificação do jogador (nome, unidade e posições).
   - Dropdown **`Status do elenco`** (`Input/Dropdown`: `Disponível`, `Indisponível`, `Lesionado`, `Reformado`).
   - Bloco somente leitura **`"Motivo informado pelo jogador"`** (exibido quando o jogador enviou motivo pelo Perfil; dado privado visível apenas ao próprio jogador e ao staff).
   - Dropdown obrigatório **`Tipo de indisponibilidade`** (`Justificada` | `Injustificada`) exibido quando `Status = Indisponível`; exige escolha explícita antes de salvar.
   - Campo condicional **`Data prevista de retorno`** (`Input/TextField` / `type="date"`), exibido apenas quando `Status = Lesionado` (opcional; rejeita datas passadas no fuso `America/Sao_Paulo` e limpa automaticamente ao trocar para outro status).
   - Campo **`Observação`** (`Input/Textarea` `71:194`, opcional, até 500 caracteres — para detalhes de suspensão, afastamento ou retorno — história 16).
   - Nota informativa fixa: `"Alterar o status do elenco atualiza o cadastro geral do jogador e não altera a disponibilidade de um jogo específico."` (história 19).
   - Rodapé com botões **`Cancelar`** (`Secondary`) e **`Salvar alteração`** (`Primary`).

### Desktop (`>= 1024px`) — Sidebar com Ícone + Rótulo (`D1`)
- Navegação lateral esquerda fixa com **ícone Lucide `20×20` + rótulo `Oxygen 14px`** em cada item (`Home`, `Evento`, `Playbook`, `Jogo`, `Elenco` ativo em pílula `#0F2D52`, `Perfil`).
- Barra de filtros superior em linha única + tabela densa de alta legibilidade (`tabular-nums`) com colunas para `Jogador`, `Unidades`, `Posições`, `Status do elenco`, `Observação & Retorno previsto`, `Taxa de comparecimento` e `Ações rápidas`, mantendo o painel de aprovação e gestão de staff do head coach à direita.

---

## 3. Estados da Tela e dos Componentes

| Estado | Comportamento visual e acessível |
| :--- | :--- |
| **Carregando (`loading`)** | Skeleton para os 4 contadores de status do elenco, barra de filtros e 6 linhas da lista de jogadores (`aria-busy="true"`). |
| **Vazio (`empty`)** | 1) Nenhum jogador corresponde à combinação de filtros (`Unidade + Posição + Status`): `"Nenhum jogador encontrado para os filtros aplicados"` + botão `"Limpar filtros"`.<br>2) Fila de aprovação de staff vazia (para head coach): `"Nenhum cadastro de staff pendente no momento."` |
| **Erro (`error`)** | Falha ao atualizar o status do elenco ou aprovar staff: mantém o modal aberto com alerta `role="alert"` (`"Não foi possível salvar a alteração de status do elenco."`) e botão `"Tentar novamente"`. |
| **Sucesso (`default`)** | Atualização imediata do cartão do jogador e dos contadores superiores (`"Status do elenco de Lucas Mendes atualizado para Lesionado (retorno previsto: 05/12)"`) anunciada em `aria-live="polite"`. |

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
  - **Não tem mais** atalho de consulta ao elenco no Perfil/Jogo: a lista de companheiros (`Nome`, `Unidades`, `Posições` e `Status do elenco`) deixou de ser exposta ao jogador junto com a remoção do modal/gaveta (2026-12-01).

---

## 5. O que NÃO aparece para Jogador

1. **A aba Elenco na barra inferior (mobile, exibida somente como ícone `users`) ou na navegação lateral (desktop, ícone + rótulo)** (regra expressa na seção "Telas do MVP" do spec: *"A aba Elenco não aparece para jogador"*).
2. **Controles de alteração de status do elenco, edição de observação e edição de data prevista de retorno** (histórias 15, 16, 17).
3. **Formulário para registrar jogador pré-cadastrado no elenco** (história 77).
4. **Fila de cadastros de staff pendentes, concessão de subpapel de coordenador de special teams e revogação de papel de staff** (histórias 9, 10, 75, 76).
5. **Relatório administrativo de taxa de comparecimento de todos os jogadores** para cobrança de padrão de ausência (história 56).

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
| 1 | **`ColStatus`** (`2:1283`, `2:1319`, `2:1336`, `2:1353`, `2:1387`) | `242px` | *(nenhum)* | Pílula `Badge/RosterStatus` (`19:518`) | `Oxygen Bold 13px`, `line-height: auto`, `letter-spacing: 0%`, `text-case: original` | Ver tabela de badges abaixo | `HORIZONTAL`, `align: center`, `justify: flex-start`, `gap: 8px` |
| 2 | **`ColJogador`** (`2:1286`, `2:1322`, `2:1339`, `2:1356`, `2:1390`) | `150px` | `"Jogador"` (`2:1287`) | Nome do jogador (ex.: `"Thiago Almeida"` `2:1341`) | Rótulo: `Oxygen Regular 11px` (`auto`, `0%`)<br>Valor: `Oxygen Bold 15px` (`auto`, `0%`) | Rótulo: `#6B7280` (`1.0`)<br>Valor: `#111827` (`1.0`) | `VERTICAL`, `gap: 4px`, `align: flex-start` |
| 3 | **`ColUnidade`** (`2:1289`, `2:1325`, `2:1342`, `2:1359`, `2:1393`) | `140px` | `"Unidade"` (`2:1290`) | Unidades separadas por vírgula (ex.: `"Defesa, Special teams"` `2:1344`) | Rótulo: `Oxygen Regular 11px`<br>Valor: `Oxygen Regular 15px` (`auto`, `0%`) | Rótulo: `#6B7280` (`1.0`)<br>Valor: `#374151` (`1.0`) | `VERTICAL`, `gap: 4px`, `align: flex-start` |
| 4 | **`ColPosicoes`** (`2:1292`, `2:1328`, `2:1345`, `2:1362`, `2:1396`) | `110px` | `"Posições"` (`2:1293`) | `PosValue` (`HORIZONTAL`, `gap: 8px`): siglas (ex.: `"WR, KR"` `2:1295`) + pílula opcional `"CB (pendente)"` (`2:1296`, `pad: 4px 10px`, `r: 999`) | Rótulo: `Oxygen Regular 11px`<br>Siglas: `Oxygen Regular 15px`<br>Pílula pendente: `Oxygen Bold 12px` | Rótulo: `#6B7280`<br>Siglas: `#111827`<br>Pílula: bg `#FEF3C7`, texto `#92400E` | `VERTICAL`, `gap: 4px`, `align: flex-start` (`PosValue` `align: center`) |
| 5 | **`ColContext`** (`2:1298`, `2:1332`, `2:1349`, `2:1366`, `2:1400`) | `220px` | Dinâmico por status (ver Seção 2) | Texto direto de motivo / observação / retorno (sem aspas, sem ícone, sem caixa interna) | Rótulo: `Oxygen Regular 11px` (`auto`, `0%`)<br>Valor: `Oxygen Regular 14px` (`auto`, `0%`) | Rótulo: `#6B7280` (`1.0`)<br>Valor: `#374151` (`1.0`) ou **`#991B1B`** (`1.0`, quando `Lesionado`) | `VERTICAL`, `gap: 4px`, `align: flex-start` |
| 6 | **`Button: Alterar status`** (`71:266`, `71:270`, `71:274`, `71:278`, `71:282`) | `141px` × `44px` | *(nenhum)* | Instância de `Button / Variant=Secondary` (`19:422`) com rótulo `"Alterar status"` | `Oxygen Bold 14px` (`auto`, `0%`) | Bg `#FFFFFF` (`1.0`), stroke `1px solid #E3E7EC`, texto `#0F2D52` (`1.0`), `box-shadow: 0 3px 1px rgba(0, 0, 0, 0.15)` | `HORIZONTAL`, `align/justify: center`, `pad: 12px 24px`, `r: 12px`, `min-height: 44px` |

> **Nota de quebra/truncamento (Desktop `D1`)**: no Figma, os nós `TEXT` em `ColContext` usam `textTruncation: DISABLED` (`maxLines: null`, `textAutoResize: WIDTH_AND_HEIGHT`), o que em textos longos faz o mock estático encostar na coluna vizinha. Na implementação web (`apps/web`), cada célula deve ter `min-width: 0` e permitir quebra de linha natural (`white-space: normal; overflow-wrap: anywhere`) — sem truncar silenciosamente o motivo do jogador.

### 2. Hierarquia da Célula de Motivo / Observação / Retorno (`ColContext` em `D1` e `ColObservacao` em `M4`)

Em **todos** os estados no Figma, a célula segue a mesma estrutura limpa de **2 linhas verticais (`micro-rótulo` + `texto direto`)**, **sem** caixa interna, **sem** aspas e **sem** ícone lateral:

| Status / Variante | Exemplo Real no Figma (`D1` / `M4`) | Micro-rótulo exato (`11px #6B7280`) | Formato & Texto no Figma | Cor do Valor (`14px` D1 / `13px` M4) |
| :--- | :--- | :--- | :--- | :--- |
| **`Indisponível (Justificada)`** | `Thiago Almeida` (`D1` `2:1335` → `ColContext` `2:1349`; `M4` `2:2053` → `ColObservacao` `2:2068`) | **`Motivo / Observação`** (`2:1350` / `2:2069`) | `"Viagem a trabalho até 20/12"` (`2:1351` / `2:2070`) | `#374151` (`opacity: 1`) |
| **`Indisponível (Aguardando análise)`** | `Mateus Ferreira` (`D1` `2:1352` → `ColContext` `2:1366`) | **`Motivo (enviado pelo jogador)`** (`2:1367`) | `"Compromisso familiar — em análise"` (`2:1368`) | `#374151` (`opacity: 1`) |
| **`Indisponível (Injustificada)`** | Badge mestre `71:181` *(sem linha dedicada de exemplo em `D1`/`M4`)* | **`Motivo / Observação`** *(mesma convenção de `Justificada`)* | Motivo informado e/ou observação disciplinar/suspensão do staff | `#374151` (`opacity: 1`) |
| **`Lesionado`** | `Lucas Mendes` (`D1` `2:1318` → `ColContext` `2:1332`; `M4` `2:2035` → `ColObservacao` `2:2050`) | **`Observação / Retorno`** (`2:1333` / `2:2051`) | `"Retorno: 05/12/2026 • Entorse no tornozelo"` (`2:1334` / `2:2052`) — prefixo `Retorno: DD/MM/AAAA` + separador ` • ` + observação | **`#991B1B`** (`opacity: 1`) |
| **`Disponível`** | `Gabriel Silva` (`D1` `2:1282` → `2:1298`; `M4` `2:1997` → `2:2014`) | **`Observação / Retorno`** (`2:1299` / `2:2015`) | `"Apto para jogo"` (`2:1300` / `2:2016`) | `#374151` (`opacity: 1`) |
| **`Reformado`** | `Bruno Rocha` (`D1` `2:1386` → `2:1400`) | **`Observação / Retorno`** (`2:1401`) | `"Histórico do elenco (2024–2025)"` (`2:1402`) | `#374151` (`opacity: 1`) |

**Regras de composição de conteúdo na célula `ColContext` / `ColObservacao` (handoff `apps/web`)**:
1. **Apenas motivo do jogador** (`unavailabilityReason` preenchido, `note` vazio): micro-rótulo `"Motivo (enviado pelo jogador)"` (quando `Aguardando análise`) ou `"Motivo / Observação"` (quando classificado) + texto direto do motivo (`#374151`, sem aspas).
2. **Apenas observação do staff** (`note` preenchido, sem `unavailabilityReason`): micro-rótulo `"Observação / Retorno"` (ou `"Motivo / Observação"` em `Indisponível`) + texto direto da observação (`#374151`).
3. **Motivo do jogador + observação do staff simultâneos** *(cenário combinado não instanciado separadamente nos mocks estáticos de `D1`/`M4`)*: manter o mesmo bloco `ColContext` (`gap: 4px` desktop / `2px` mobile) exibindo primeiro `"Motivo (enviado pelo jogador)"` + valor do motivo e, logo abaixo (`margin-top: 6px`), `"Observação do staff"` (`11px #6B7280`) + valor da observação (`14px` D1 / `13px` M4 `#374151`) — ou separados por ` • ` quando exibidos numa única linha compacta, nunca ocultando o motivo do jogador.
4. **`Lesionado` com data prevista de retorno**: micro-rótulo `"Observação / Retorno"` + `"Retorno: DD/MM/AAAA"` (ou `"Retorno: DD/MM/AAAA • <observação>"` quando houver nota) em `#991B1B`.
5. **Vazio** (nenhum motivo, observação ou retorno): micro-rótulo `"Observação / Retorno"` + `"—"` em `#6B7280` (ou ocultar o bloco `ColObservacao` no mobile se desejado para economizar altura).

### 3. Layout do Cartão Mobile (`M4` — `2:1977`)

- **Lista `StaffRowCards` (`2:1996`)**: `width: 354px`, `layout: VERTICAL`, `gap: 10px` (dentro de `ContentArea` `2:1985` `390×724`, `padding: 14px 18px`).
- **Container `RowCard` (`2:1997`, `2:2017`, `2:2035`, `2:2053`)**:
  - Dimensão: `width: 354px`, altura automática (`205px` em `Gabriel Silva` `2:1997` com badge na linha do nome; `237px` em `Thiago Almeida` `2:2053` com badge longo em linha própria).
  - Layout: `VERTICAL`, `gap: 10px`, `padding: 14px 16px`, `align: flex-start`.
  - Superfície: `background: #FFFFFF` (`opacity: 1`), `border-radius: 13px`, `box-shadow: 0 2px 4px rgba(15, 23, 42, 0.06)`.
- **Ordem vertical exata dentro do cartão mobile (`M4`)**:
  1. **`TopRow` (`2:1998`, `2:2036`, `2:2054` — `322×35px`, `HORIZONTAL`, `SPACE_BETWEEN`, `CENTER`)**:
     - Esquerda: `ColJogador` (`VERTICAL`, `gap: 2px`): `"Jogador"` (`11px Regular #6B7280`) + Nome (`15px Bold #111827`).
     - Direita *(apenas para badges curtos: `Disponível`, `Lesionado`, `Reformado`)*: `StatusPill` (`2:2002` / `2:2040`, `pad: 4px 11px`, `12px Bold`).
  2. **`StatusBadgeRow` (`71:299` em `Thiago Almeida` `2:2053` — `HORIZONTAL`, `gap: 6px`, logo abaixo de `TopRow`)**:
     - Para badges longos de indisponibilidade (`Indisponível (Justificada)`, `Indisponível (Injustificada)`, `Indisponível (Aguardando análise)`), o `Badge/RosterStatus` (`71:300`, `13px Bold`, `h: 26px`) ocupa sua própria linha logo abaixo do nome para evitar compressão ou quebra do título.
  3. **`MetaColumns` (`2:2004`, `2:2042`, `2:2060` — `322px`, `HORIZONTAL`, `SPACE_BETWEEN`, `gap: 8px`)**:
     - Esquerda `ColUnidade` (`140px`, `VERTICAL`, `gap: 2px`): `"Unidade"` (`11px #6B7280`) + valor (`13px Regular #374151`).
     - Direita `ColPosicoes` (`160px`, `VERTICAL`, `gap: 2px`): `"Posições"` (`11px #6B7280`) + `PosRow` (`13px Regular #111827` + pílula pendente opcional `11px Bold` `#FEF3C7`/`#92400E`).
  4. **`ColObservacao` (`2:2014`, `2:2050`, `2:2068` — `322px`, `VERTICAL`, `gap: 2px`)**:
     - Micro-rótulo (`11px Regular #6B7280`: `"Motivo / Observação"`, `"Motivo (enviado pelo jogador)"` ou `"Observação / Retorno"`).
     - Texto (`13px Regular`, `textAutoResize: HEIGHT` — largura total `322px` com quebra livre sem truncamento; `#374151` ou `#991B1B` para `Lesionado`).
  5. **`Button: Alterar status` (`71:302`, `71:304` — `322×44px`, full-width)**:
     - Instância de `Button / Variant=Secondary` (`19:422`), `pad: 12px 24px`, `r: 12px`, `1px solid #E3E7EC`, `#FFFFFF`, texto `#0F2D52` `14px Bold`, `box-shadow: 0 3px 1px rgba(0, 0, 0, 0.15)`.

### 4. Tokens Exatos de `Badge/RosterStatus` (`19:518`) e `Card/RosterRow` (`19:648`)

| Variante (`Badge/RosterStatus` `19:518`) | Node ID | Rótulo exato | Fundo (`hex`) | Borda (`1px`) | Texto (`Oxygen Bold 13px`) | Padding & Radius |
| :--- | :---: | :--- | :---: | :--- | :---: | :--- |
| `Status=Disponivel` | `19:510` | `✓ Disponível` | `#D3F8E4` | `#16A34A` (sólida) | `#0A5B42` | `4px 10px`, `r: 999px`, `h: 26px` |
| `Status=Indisponivel` *(genérico)* | `19:512` | `! Indisponível` | `#FEF3C7` | `#D97706` (sólida) | `#92400E` | `4px 10px`, `r: 999px`, `h: 26px` |
| `Status=IndisponivelJustificada` | `71:179` | `! Indisponível (Justificada)` | `#FEF3C7` | `#D97706` (sólida) | `#92400E` | `4px 10px`, `r: 999px`, `h: 26px` |
| `Status=IndisponivelInjustificada` | `71:181` | `! Indisponível (Injustificada)` | `#FFEDD5` | `#C2410C` (sólida) | `#9A3412` | `4px 10px`, `r: 999px`, `h: 26px` |
| `Status=IndisponivelPendente` | `71:183` | `! Indisponível (Aguardando análise)` | `#EFF6FF` | `#2563EB` (tracejada `[4, 3]`) | `#1E40AF` | `4px 10px`, `r: 999px`, `h: 26px` |
| `Status=Lesionado` | `19:514` | `+ Lesionado` | `#FEE2E2` | `#DC2626` (sólida) | `#991B1B` | `4px 10px`, `r: 999px`, `h: 26px` |
| `Status=Reformado` | `19:516` | `— Reformado` | `#F3F4F6` | `#9CA3AF` (sólida) | `#374151` | `4px 10px`, `r: 999px`, `h: 26px` |

- **`Card/RosterRow` (`19:648`)**: componente base compacto (`Layout=Desktop` `19:624`: `620×72px`, `pad: 16px 20px`, `gap: 24px`, `r: 13px`, `#FFFFFF`, `1px solid #E5E7EB`; `Layout=Mobile` `19:637`: `354×104px`, `pad: 16px`, `gap: 12px`) contendo os 4 slots fundamentais (`Badge/RosterStatus`, `Jogador`, `Unidade`, `Posições`). As telas operacionais `D1` (`2:1224`) e `M4` (`2:1977`) estendem essa base com a célula `ColContext` / `ColObservacao` e o botão `Alterar status`.

### 5. Referências Visuais Exportadas (PNGs `@1x` e `@2x`)

Arquivos exportados diretamente do Figma (sem edição do canvas) em `/Users/andre.figueiredo/.gemini/antigravity-cli/brain/96415552-c737-4e2b-8b21-5f947a29225e/figma/`:
- `D1-elenco.png` / `D1-elenco@2x.png` (`2:1224`)
- `M4-elenco.png` / `M4-elenco@2x.png` (`2:1977`)
- `D1-row-justificada.png` / `D1-row-justificada@2x.png` (`2:1335` — Thiago Almeida)
- `D1-row-pendente.png` / `D1-row-pendente@2x.png` (`2:1352` — Mateus Ferreira)
- `D1-row-lesionado.png` / `D1-row-lesionado@2x.png` (`2:1318` — Lucas Mendes)
- `M4-row-justificada.png` / `M4-row-justificada@2x.png` (`2:2053` — Thiago Almeida)
