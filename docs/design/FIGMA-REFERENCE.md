# Referência Figma — shadcncraft Free Starter Kit (`docs/design/FIGMA-REFERENCE.md`)

Análise técnica, arquitetura de tokens e guia de paridade entre o arquivo oficial **shadcn UI Kit – shadcncraft – Free Starter Kit (Community)** (`node-id=7050-2702`), o inventário autenticado ([`FIGMA-COMPONENT-INVENTORY.md`](./FIGMA-COMPONENT-INVENTORY.md)), a biblioteca React P0 implementada em [`apps/web/src/components/ui/`](../../apps/web/src/components/ui/README.md) e o protótipo navegável em [`docs/design/prototype/`](./prototype/index.html).

- **URL de referência**: `https://www.figma.com/design/bl5eJw33wjuSWJwGZ3KUnl/shadcn-UI-Kit-%E2%80%93-shadcncraft-%E2%80%93-Free-Starter-Kit--Community-?node-id=7050-2702&p=f&t=Eg5DGlusJnGSI2Wq-0`
- **File Key**: `bl5eJw33wjuSWJwGZ3KUnl`
- **Node focado**: `7050:2702` (`Start here` — quadros `10354:4189` e `10335:6000` da arquitetura **shadcncraft v3**)
- **Inventário completo extraído da sessão autenticada**: [`docs/design/FIGMA-COMPONENT-INVENTORY.md`](./FIGMA-COMPONENT-INVENTORY.md) (`25` páginas, `25 COMPONENT_SET`s com `439` variantes, `10 COMPONENT`s isolados e `1.159` variáveis locais)
- **Biblioteca React P0 implementada**: [`apps/web/src/components/ui/`](../../apps/web/src/components/ui/FIGMA-REACT-MATRIX.md) (`primitives/` + `composed/`)

---

## 1. Diagnóstico Real de Acesso (Sessão Autenticada vs. Dev Mode vs. API REST)

1. **Design Mode Autenticado + Runtime `window.figma` + Painel `&view=variables` (`100% EXTRAÍDO`)**:
   - Na sessão autenticada do Figma, extraímos diretamente via `window.figma` todas as **1.159 variáveis locais** distribuídas nas 3 coleções (`Tailwind`: `528`, `Style`: `553` com todos os 8 modos incluindo `Vega`, e `Mode`: `78` em `Light` e `Dark`), além das `componentPropertyDefinitions` de todos os `25 COMPONENT_SET`s e `10 COMPONENT`s.
2. **Dev Mode (`&m=dev`) (`BLOQUEADO NO PLANO FIGMA FREE`)**:
   - Requer assinatura **Figma Professional** (*"Upgrade to work in Dev Mode"*). Essa restrição foi integralmente suprida pela extração da árvore de cena (`window.figma`) combinada aos artefatos TSX oficiais gratuitos de `https://shadcncraft.com/r/radix-vega/<item>.json`.
3. **Itens Pro do Catálogo `shadcncraft` (`BLOQUEADOS SEM LICENÇA COMERCIAL`)**:
   - Os quadros da página `Pro` (`10335:4860`) no arquivo gratuito são capturas estáticas de vitrine. Toda a implementação do **Playbook do Time** usa exclusivamente os componentes e tokens abertos do kit + HTML5/CSS nativo, sem qualquer dependência de licença paga.

---

## 2. Arquitetura do Kit (`Tailwind` → `Style: Vega` → `Mode: Light & Dark`)

### 2.1. Cadeia das 3 Coleções de Variáveis (`1.159 variáveis`)

Em `docs/design/prototype/styles.css` (bloco `/* shadcncraft:tokens:start */`), reproduzimos fielmente a resolução em 3 camadas do Figma:

1. **Collection 1 — `Tailwind` (`VariableCollectionId:9880:18406` — 528 variáveis)**:
   - Primitivas de cor (`neutral/50..950`, `emerald`, `green`, `amber`, `red`, `sky`, `violet`), escala de espaçamento base `4px` (`--space-1` a `--space-12`) e raios brutos.
2. **Collection 2 — `Style: Vega` (`VariableCollectionId:9880:18408`, modo `9880:6` — 553 variáveis)**:
   - Tipografia `Inter` (`--font-sans`, `--font-heading`) e `Geist Mono` / `JetBrains Mono` (`--font-mono`) com `font-variant-numeric: tabular-nums`.
   - Biblioteca de ícones `icon-library/lucide = true` (`[data-slot="icon"]`, `16×16px`, `stroke-width: 2`).
   - Raios de componente do modo `Vega`: `--component-button-radius: 8px` (`radius/md`), `--component-input-radius: 8px` (`radius/md`), `--component-card-radius: 14px` (`radius/xl`), `--component-badge-radius: 26px` (`radius/4xl`).
   - Adaptação obrigatória de domínio: `--touch-min: 44px` em todos os controles acionáveis (`Button`, `Input`, `Select`, `TabsTrigger`, `Chip`, itens de navegação).
3. **Collection 3 — `Mode` (`VariableCollectionId:9880:18407` — 78 variáveis)**:
   - **`Vega Light` (`[data-theme="light"]` — PADRÃO)**: superfície limpa e neutra fiel ao Figma (`--background: #FFFFFF`, `--canvas: #FAFAFA`, `--card: #FFFFFF`, `--foreground: #0A0A0A`, `--primary: #171717`, `--secondary: #F5F5F5`, `--muted: #F5F5F5`, `--muted-foreground: #525252` com contraste `7.5:1` AA, `--border: #E5E5E5`, `--input: #D4D4D4`).
   - **`Vega Dark` (`[data-theme="dark"]` — ALTERNATIVO)**: escala neutra `neutral-950/900` fiel ao modo escuro do kit (`--background: #0A0A0A`, `--card: #171717`, `--foreground: #FAFAFA`, `--primary: #E5E5E5`, `--secondary: #262626`, `--muted-foreground: #A3A3A3` com contraste `6.9:1` AA, `--border: #262626`, `--input: #404040`, `--bg-input-30: #1D1D1D`).
   - **Zero layout genérico de IA ou dashboard tático neon**: o protótipo abandona fundos azul-marinho saturados e quadros verde-escuro artificiais em favor da composição editorial e limpa do **Vega**, inclusive no diagrama da jogada (`--diagram-surface: #F8FAFC` no Light e `#121820` no Dark).

### 2.2. Paridade 1:1 entre Figma, Biblioteca React P0 (`apps/web/src/components/ui/`) e Protótipo

O protótipo em `docs/design/prototype/index.html` e `styles.css` consome exatamente a mesma anatomia `data-slot`, `data-variant`, `data-size`, `data-state` e classes `.ui-*` implementadas em `apps/web/src/components/ui/`:

| Origem no Figma (`Node ID`) | Componente em `apps/web/src/components/ui/` | Atributos `data-slot` & Variantes no Protótipo | Estados Demonstrados ao Vivo no Protótipo |
| :--- | :--- | :--- | :--- |
| `2814:11933` / Set `9892:5454` (`308` vars) | `primitives/button.tsx` (`.ui-btn`) | `data-slot="button"`, `data-variant="default \| primary \| secondary \| outline \| ghost \| link \| destructive \| success"`, `data-size="sm \| default \| lg \| icon"` | `default`, `hover` (`data-state="hover"`), `focus` (`data-state="focus"`), `disabled`, `loading` (`aria-busy="true"` + `<Spinner>`), `error` (`aria-invalid="true"`) |
| `9713:3107` / Set `9892:4091` (`20` vars) | `primitives/badge.tsx` (`.ui-badge`) | `data-slot="badge"`, `data-variant="default \| secondary \| outline \| destructive \| ghost \| link \| success \| warning \| offense \| defense \| st \| new \| available \| unavailable \| injured \| retired \| position"` |Variantes base do shadcn + variantes de domínio com independência de cor (borda sólida, tracejada, dupla, pontilhada + glifo + texto) |
| `2819:27270` / Set `9892:11430` (`21` vars) | `primitives/input.tsx` (`.ui-input`) | `data-slot="input"`, `data-state="hover \| focus \| disabled \| error"` | `default`, `hover`, `focus` (`effect: focus/input`), `disabled`, `error` (`aria-invalid="true"`) |
| Base Kit / `9881:54151` (`9892:18616`) | `primitives/select.tsx` (`.ui-select`) & `<textarea data-slot="textarea">` | `data-slot="select"`, `data-slot="textarea"` | `default`, `hover`, `focus`, `disabled`, `error` (`aria-invalid="true"`) |
| `10317:66519` / Comp `10292:63620` | `primitives/spinner.tsx` (`.ui-spinner`) | `data-slot="spinner"`, `role="status"` (`sm`, `default`, `lg`) | Dentro de botões `aria-busy="true"` e no painel global de carregamento |
| `9880:18319` / Sets `9892:3711`, `3738` | `primitives/avatar.tsx` (`.ui-avatar`) + `AvatarStack` | `data-slot="avatar"`, `data-slot="avatar-fallback"`, `data-slot="avatar-stack"`, `data-slot="avatar-stack-overflow"` | Tamanhos `sm`, `default`, `lg`, indicador `.ui-avatar__badge` e pilha com `+25` |
| `9892:14579` / Set `9892:14300` (`9` vars) | `primitives/section-heading.tsx` (`.ui-section-heading`) | `data-slot="section-heading"`, `section-heading-tagline`, `section-heading-title`, `section-heading-body`, `section-heading-actions` | `data-justification="space-between \| left \| center"`, `data-size="large \| small"` |
| `9880:2019` / Set `9883:5748` (`Banner 10`) | `primitives/banner.tsx` (`.ui-banner`) | `data-slot="banner"`, `data-variant="default \| highlight \| warning"` | Banner de instalação PWA + Web Push na Home com ação de dispensar |
| Registry `image-zoom` + Modal | `primitives/dialog.tsx` (`.ui-dialog`) | `data-slot="dialog"`, `dialog-panel`, `dialog-header`, `dialog-title`, `dialog-description`, `dialog-footer`, `dialog-close` | Modais nativos `<dialog>` para Cadastro/Login, Exclusão de Conta, Demo P0 e Zoom da Jogada |
| `2819:20398` / Sets `9892:10458`, `10376`, `10403` | `composed/card.tsx` (`.ui-card`) | `data-slot="card"`, `card-header`, `card-title`, `card-description`, `card-content`, `card-footer` | `data-variant="default \| highlight \| warning \| danger"`, `data-size="default \| sm"` |
| `9880:5406` (`Contact 11`) + `component/field/*` | `composed/field.tsx` (`.ui-field`) | `data-slot="field"`, `field-label`, `field-hint`, `field-error` (`role="alert"`) | Normal, `data-disabled="true"` e `data-invalid="true"` (validação ao vivo da justificativa) |

---

## 3. O que foi Adotado e Adaptado vs. O que foi Rejeitado

| Elemento do Kit Figma (`bl5eJw33wjuSWJwGZ3KUnl`) | Decisão | Como foi aplicado no Playbook do Time |
| :--- | :--- | :--- |
| **Estilo `Vega` com `Light` como padrão e `Dark` alternativo** | **Adotado (`P0`)** | `Vega Light` é o tema padrão (`data-theme="light"`), com alternância instantânea para `Vega Dark` (`data-theme="dark"`) na barra superior do protótipo. |
| **Controles `Button`, `Input`, `Select`, `Textarea` (`36px` no Figma)** | **Adaptado (`>= 44×44px`)** | Elevados para `min-height: 44px` e `font-size: 16px` para operação de toque em campo e prevenção de auto-zoom no iOS Safari. |
| **`Badge` (`Set 9892:4091`)** | **Adaptado (Independência de Cor)** | Além das 8 variantes base, inclui as variantes de domínio (`offense`, `defense`, `st`, `new`, `available`, `unavailable`, `injured`, `retired`, `position`) combinando cor + borda distinta + glifo + texto. |
| **`Banner 10` (`Set 9883:5748`) e `Contact 11` (`Set 9883:8297`)** | **Adotados e Adaptados** | Convertidos no `<PwaInstallBanner>` (Home) e no cartão `"Falar com o Staff"` (Perfil/Evento — História 78). |
| **`Top Navigation 5` (`Set 9883:12288`)** | **Rejeitado** | Substituído pelo `<AppShell>` com barra inferior fixa **somente ícone** no celular (`< 1024px`, respeitando `safe-area-inset-bottom`, alvos `>= 44×44px`, nome acessível por `aria-label`) e Sidebar fixa no desktop (`>= 1024px`), com ícone Lucide + rótulo em cada item e a aba **Elenco** oculta quando `papel === 'jogador'`. |
| **Blocos de Marketing (`Benefits 13`, `FAQ 4` como página, `Footer 4`, `Newsletter Signup 5`, `Testimonial 11`, `Star rating`, `Kbd`)** | **Rejeitados** | Fora do escopo operacional do MVP. |

---

## 4. Validação Responsiva Realizada no Protótipo Legado (`Cards 01–03`) e Referência Ativa (`Card 04+`)

> **Nota (Card 04 em diante)**: o protótipo HTML em `docs/design/prototype/` está **congelado como legado (Cards 01–03)** e não recebe edições do Card 04. A fonte visual ativa para navegação com ícones (`D1`/`D2`), footer mobile somente ícone (`M1`/`M2`/`M4`/`M5`) e biblioteca de componentes é o arquivo **Figma `Navs Playbook`** (`6Ix8cUX0Xaj2Q44w7A1YQC`, página `0:1`, Section `Componentes` `19:280`).

A validação histórica do protótipo legado (`docs/design/prototype/index.html` + `styles.css`, Cards 01–03) cobriu:
1. **Desktop `1440×1024` (`Vega Light` & `Vega Dark`)**:
   - Sidebar esquerda fixa (`264px`, tokens `--sidebar-*`) com `<ProfileCard>` no rodapé;
   - Grids de 2 e 3 colunas e layout mestre-detalhe (`5fr / 7fr`) no Playbook e no Game Plan;
   - Catálogo interativo `Componentes Figma & P0` exibindo todos os swatches, variantes e estados lado a lado;
   - Zero overflow horizontal (`scrollWidth <= clientWidth`).
2. **Mobile `390×844` (`Vega Light` & `Vega Dark`)**:
   - Barra de navegação inferior fixa (`[data-slot="bottom-nav"]`) com `env(safe-area-inset-bottom)` e alvos `>= 44×44px`;
   - Aba **Elenco** estritamente ausente para `jogador` e visível para `staff`;
   - Empilhamento em 1 coluna sem truncamento e sem barra de rolagem horizontal.

---

## 5. Alinhamento ao InvoiceXpress em Produção (`Inputs`, `Botões` e Colapso da Sidebar)

A partir do **Card 04**, os controles de formulário, botões e a transição do menu lateral em **Perfil** seguem exatamente os computed styles extraídos em produção do InvoiceXpress (`/settings/my-profile` e `/dashboard`), aplicados primeiro nos componentes mestre da Section `Componentes` (`19:280`) do Figma `Navs Playbook`:

### 5.1. Inputs (`Input/TextField` `19:461`, `Input/Search` `19:465`, `Input/FilterSelect` `19:472`)
- **Geometria e tipografia**: `min-height: 44px`, `border-radius: 12px` (`rounded-xl`), padding `10px 20px`, `Oxygen Regular 14px` (`16px` mínimo no mobile para evitar auto-zoom no iOS), transição `100ms cubic-bezier(0.4, 0, 0.2, 1)`.
- **Default**: fundo `#FFFFFF` (Dark `#222A38`), borda `1px solid #D1D5DB` (Dark `#353C47`), texto `#374151` (Dark `#B6BCC7`), placeholder `#6B7280`.
- **Focus (`54:619`)**: borda mantida em `1px solid #D1D5DB` com sombra/halo suave externo `box-shadow: 0 0 8px rgba(192, 193, 196, 1)` (`#C0C1C4`), sem anel grosso escuro.
- **Disabled (`54:621`) e ReadOnly (`19:457`)**: fundo sólido `#E7EAEE` (Dark `#2A3244`), borda `1px solid #E3E7EC` (Dark `#353C47`), texto `#6B7280`, **`opacity: 1`** (nunca lavado com opacidade reduzida).
- **Error (`19:459`)**: borda `1px solid #DC2626` + sombra suave `0 0 8px rgba(220, 38, 38, 0.25)`.

### 5.2. Botões (`Button` `19:435`)
- **Base**: `min-height: 44px`, `border-radius: 12px` (`rounded-xl`), padding `12px 24px`, `Oxygen Bold 14px`, sombra `drop-shadow(0 3px 1px rgba(0, 0, 0, 0.15))`.
- **Primary (`19:420`)**: fundo `var(--club-primary)` (`#0F2D52`), texto `#FFFFFF`, sem borda, com `drop-shadow`.
- **Secondary (`19:422`)**: fundo `#FFFFFF` (Dark `#222A38`), texto `var(--club-primary)` (`#0F2D52`), borda `1px solid #E3E7EC` (Dark `#353C47`), hover `#F6F8FA` (Dark `#2A3244`), com `drop-shadow`.
- **Destructive (`19:433`)**: fundo `#DC2626` (hover `#B91C1C`), texto `#FFFFFF`, sem borda, com `drop-shadow`.
- **Disabled (`19:431`)**: fundo sólido **`#E7EAEE`** (Dark `#2A3244`), texto **`#6B7280`** (Dark `#868D9A`), sem borda, **`opacity: 1`** (idêntico ao botão `Guardar` desabilitado do InvoiceXpress), mantendo `drop-shadow(0 3px 1px rgba(0, 0, 0, 0.15))` e `cursor: not-allowed`.
- **Google OAuth (`19:424`) e Link (`23:672`)**: preservados conforme especificação própria.

### 5.3. Animação de Colapso da Sidebar ao Entrar em Perfil (Desktop)
- **Fora de `/perfil`**: sidebar principal expandida (`~220px`, ícones `20×20` + rótulos) com sombra direita (`3px 0 6px rgba(0, 0, 0, 0.5)`); `AccountSubSidebar` desmontada.
- **Ao entrar em `/perfil`**: a sidebar principal colapsa suavemente de `~220px` para trilho **somente ícone (`~75px`)** em **`500ms cubic-bezier(0.4, 0, 0.2, 1)`** perdendo a sombra direita, enquanto o menu extra (`AccountSubSidebar`) assume a sombra lateral (`3px 0 6px rgba(0, 0, 0, 0.5)`) e desliza junto à esquerda conforme o trilho principal encolhe.
- **Ao sair de `/perfil`**: o menu extra fecha/desmonta e a sidebar principal volta a expandir para `~220px` em `500ms` (respeitando `prefers-reduced-motion: reduce`).

### 5.4. Dropdowns Básicos (`Input/Dropdown` `54:667` + `Input/DropdownItem` `54:638`)
Alinhados ao dropdown `"Opções"` usado dentro de `"Datas"` em Orçamentos no InvoiceXpress:
- **Trigger fechado (`54:641`)**: `h=44px` (`min-height: 44px`), `border-radius: 12px`, padding `10px 12px 10px 16px`, `Oxygen Regular 14px` (`16px` no mobile), Light `#FFFFFF` / borda `1px #D1D5DB` / texto `#374151`, Dark `#222A38` / borda `1px #353C47` / texto `#B6BCC7`, chevron SVG `14×14` (`viewBox="0 0 20 20"`, path `M6 8l4 4 4-4`, `stroke-width: 1.25px`, `#6B7280`), sem sombra.
- **Trigger aberto / focado (`54:645`)**: mesma borda `1px` + halo suave `0 0 8px rgba(192, 193, 196, 1)` e rotação do chevron `180°` em `100ms`.
- **Menu popover (`margin-top: 4px`)**: `border-radius: 12px`, padding interno `4px`, Light `#FFFFFF` / `1px #D1D5DB`, Dark `#222A38` / `1px #353C47`, sombra `0 4px 6px -1px rgba(0, 0, 0, 0.10), 0 2px 4px -1px rgba(0, 0, 0, 0.06)`.
- **Itens (`Input/DropdownItem` `54:638`)**: padding `8px 12px`, `border-radius: 8px`, `Oxygen 14px`:
  - `Default`: transparente, `#374151` (Dark `#B6BCC7`);
  - `Hover` / `Selected`: pílula `var(--club-primary)` (`#0F2D52`) com texto `var(--club-primary-foreground)` (`#FFFFFF`), `Regular` no hover e `Bold` (ou `500`) no selecionado;
  - `Disabled`: transparente, `#9CA3AF`.
- **Estados `Disabled` (`54:659`) e `Error` (`54:663`)**: `Disabled` usa fill sólido `#E7EAEE` (Dark `#2A3244`), borda `1px #E3E7EC` (Dark `#353C47`), texto `#6B7280`, chevron `#9CA3AF` e `opacity: 1`; `Error` usa borda `1px #DC2626` + halo `0 0 8px rgba(220, 38, 38, 0.25)`.
- **Acessibilidade e interação (handoff `apps/web`)**:
  - Semântica ARIA: trigger com `role="combobox"` (ou `<button aria-haspopup="listbox">`), `aria-expanded`, `aria-controls` e `aria-activedescendant`; lista com `role="listbox"` e opções com `role="option"` + `aria-selected="true|false"` + `aria-disabled="true"` quando desabilitada.
  - Teclado completo: `ArrowDown` / `ArrowUp` navegam entre opções habilitadas, `Home` / `End` saltam para a primeira/última opção, `Enter` / `Space` abrem ou confirmam a seleção, `Escape` fecha devolvendo o foco ao trigger.
  - Clique externo (`pointerdown` fora do container) fecha o popover; rotação do chevron `180°` em `100ms` respeitando `prefers-reduced-motion: reduce`.

### 5.5. Textarea, Badges de Indisponibilidade e Diálogos do Card 05
- **`Input/Textarea` (`71:194`)**: `min-height: 96px`, `border-radius: 12px`, padding `12px 16px`, `Oxygen Regular 14px` (`16px` no mobile), estados `Default` (`#FFFFFF` / `1px #D1D5DB`), `Focus` (`0 0 8px #C0C1C4`), `Error` (`1px #DC2626` + halo `0 0 8px rgba(220,38,38,0.25)`), `Disabled` (fill sólido `#E7EAEE` / `1px #E3E7EC` / `#6B7280` com `opacity: 1`).
- **`Badge/RosterStatus` (`19:518` — 7 variantes)**: pílula no estilo InvoiceXpress, sem borda (`strokes: []`), `Oxygen Regular 16px`, `line-height: 24px`, texto escuro da mesma família do fundo, `padding: 4px 16px`, `radius: 16px`, altura `32px`, `clip content` desligado e sombra dupla `0 4px 6px -1px rgba(0, 0, 0, 0.10), 0 2px 4px -2px rgba(0, 0, 0, 0.10)`. Nas 3 subvariantes de indisponibilidade, o ícone Lucide (`16×16`, `stroke-width: 1.5`, cor do texto) é filho normal em Auto Layout horizontal (`gap: 6px`) à direita de `"Indisponível"`, **sem** sufixo textual na pílula (o descritivo completo fica no popover de hover):
  - `Disponivel` (`19:510`, `108×32`): `Disponível`, fundo `#DCFCE7`, texto `#065F46` (sem ícone);
  - `Indisponivel` (`19:512`, `119×32`): `Indisponível`, fundo `#FFF085`, texto `#92400E` (sem ícone);
  - `Lesionado` (`19:514`, `107×32`): `Lesionado`, fundo `#FEE2E2`, texto `#B91C1C` (sem ícone);
  - `Reformado` (`19:516`, `113×32`): `Reformado`, fundo `#E7EAEE`, texto `#4B5563` (sem ícone);
  - `IndisponivelJustificada` (`71:179`, `141×32`): `Indisponível` + Lucide `circle-check` (`16×16`, `1.5px`, `#92400E`), fundo `#FFF085`, texto `#92400E`;
  - `IndisponivelInjustificada` (`71:181`, `141×32`): `Indisponível` + Lucide `circle-x` (`16×16`, `1.5px`, `#9A3412`), fundo `#FFEDD5`, texto `#9A3412`;
  - `IndisponivelPendente` (`71:183`, `141×32`): `Indisponível` + Lucide `clock` (`16×16`, `1.5px`, `#1E40AF`), fundo `#DBEAFE`, texto `#1E40AF`.
- **`Badge/Unit` (`19:527` — 3 variantes)**: mesmo chrome (`Oxygen Regular 16/24`, `pad: 4px 16px`, `r: 16px`, `h: 32px`, sem borda, sombra dupla), rótulos em caixa alta: `Ofensiva` (`19:521`, `#E0F2FE` / `#0369A1`, `OFENSIVA`), `Defesa` (`19:523`, `#FEE2E2` / `#B91C1C`, `DEFESA`), `Special Teams` (`19:525`, `#F3E8FF` / `#7C3AED`, `SPECIAL TEAMS`).
- **`Badge/PositionPill` (`19:534` — 2 variantes)**: mesmo chrome. `Status=Aprovada` (`19:530`, `59×32`): apenas a sigla (`WR`), fundo `#D3F8E4`, texto `#065F46`, sem ícone/glifo e sem `"— Aprovada"`. `Status=Pendente` (`19:532`, `75×32`): apenas a sigla (`CB`) + Lucide `clock` (`16×16`, `1.5px`, `#92400E`, `gap: 6px` em Auto Layout puro à direita), fundo `#FEF3C7`, texto `#92400E`. Instâncias vivas nas telas: `D2` (`690:679`/`690:682`), `M2` (`696:681`/`696:684`), `D1` (`624:668`) e `M4` (`688:678`).
- **`Avatar` (`19:537`)**: circular `36×36`, `radius: 999`, fill `#E0ECFF`, iniciais `GS` em `#0F2D52`, mesma sombra dupla das badges e `clip content` desligado. Os avatares `32×32` do shell (`2:1258`, `2:1983`) preservam seu tamanho compacto.
- **`Dialog/ReportUnavailability` (`71:234`)**: superfície `#FFFFFF` (`radius: 16px`, padding `24px`), `role="dialog"` / `aria-modal="true"`, alvos `>= 44×44px`. O aviso (`71:243`, dentro de `71:242`) diz `Seu status entrará como Indisponível` e, na linha seguinte, `para classificação do staff como Justificada ou Injustificada.` O relógio `996:705` (`clock-blue`, Lucide `clock`, `16×16`, traço `1.5`, `#1E40AF`) é filho do diálogo, absoluto, em `X=253` `Y=227`, logo depois de `Indisponível`. A frase de classificação permanece.
- **Alterar status do elenco deixou de ser modal.** `Dialog/EditRosterStatus` (`71:198`) permanece na biblioteca e **não** é o destino do botão. O staff abre a subpágina `/elenco/ajustar-status/:jogadorId` (spec em `docs/design/screens/elenco.md`). O formulário é a instância de `Form/EditRosterStatus` (`111:232`) dentro da seção `Elenco — Alterar status` (`111:272`). `FormCard` (`139:651`) é o cartão branco (`#FFFFFF`, `radius: 16px`, padding `24px`, `gap: 16px`) e ocupa a largura útil inteira (`1124px` no desktop, `354px` no mobile) e a altura que sobra. `FormFooter` (`111:267`, Cancelar e Salvar) fica `16px` abaixo do cartão, fora do stroke. Voltar, cancelar e sucesso retornam a `/elenco`.

### 5.6. Shell Compartilhado (`AppShell` — Auditoria `D1`–`D3` e `M1`–`M4`)

Extraído ao vivo da sessão do Figma **`Navs Playbook`** (`6Ix8cUX0Xaj2Q44w7A1YQC`, página `0:1`) em `2026-12-03` (sem alterações no canvas), consolidando os tokens exatos do shell compartilhado entre todas as telas:

- **Fundo da página (canvas)**: `#EEF1F4` (`opacity: 1`) em todos os frames (`D1`–`D3`, `M1`–`M4`).
- **Sidebar Desktop (`D1` `2:1225`, `D2` `2:1404`, `D3` `26:370`) — Consistente nos 3 frames**:
  - Container: `220×960`, fundo `#F5F7F9`, sem borda (`strokes: []`), sombra direita `2px 0 8px rgba(15, 23, 42, 0.07)`, `padding: 28px 18px`, `gap: 24px`, `justify-content: space-between`. *(Ao entrar em `/perfil`, colapsa para `~75px` conforme §5.3.)*
  - `Brand` (`184×32`, `pad: 0 6px`, `gap: 10px`): `NavigatorsMark` `32×32`, `r: 9px`, `#0F2D52`, `"N"` `Oxygen Bold 16px #FFFFFF` + `"Navigators"` `Oxygen Bold 18px`, `ls: -1%`, `#0F2D52`.
  - Grupos (`CAMPO`, `TIME` [exclusivo staff], `CONTA`): `GroupHeader` (`pad: 0 10px`, `gap: 6px`), rótulo `Oxygen Bold 11px`, `ls: 4%`, `#6B7280` + `Divider` `164×1px` `#E5E9EC`.
  - `NavItem` (`184×44px`, `r: 13px`, `pad: 10px 14px`, `gap: 8px`): ícone Lucide `20×20` (`stroke-width: 1.5px`) + rótulo `Oxygen 14px`. Ativo: `#0F2D52` fill + `#FFFFFF Bold`; inativo: transparente + `#374151 Regular`.
  - `UserFooter` (`184×52px`, `r: 13px`, `pad: 10px 12px`, `gap: 10px`, `SPACE_BETWEEN`): `Avatar` `32×32` `r: 99px` `#E0ECFF` + iniciais `12px Bold #0F2D52`, nome `13px Bold #111827`, papel `12px Regular #6B7280`.
  - **Micro-divergência cross-frame**: `D1` (`2:1257`) exibe `ChevronIndicator` (`"▸"`, `2:2424`, `14px Bold #0F2D52`) no lado direito do `UserFooter`, enquanto `D2` (`2:1430`) e `D3` (`26:411`) omitem `"▸"` (usuário já está em Perfil). Prevalece exibir `"▸"` quando o footer aciona navegação/menu fora de `/perfil`.
- **TopBar Mobile (`M4` `2:1978` vs `M1` `2:2671` / `M2` `2:2730` vs `M3` `26:522`) — Divergência cross-frame mapeada**:
  - `M4` (Elenco, `2:1978`): `390×56px`, `#F5F7F9`, `pad: 12px 20px`, sem borda e sem sombra; esquerda `Brand` (`NavigatorsMark` `28×28 r=8` + `"Navigators"` `16px Bold -1%`); direita **`Avatar` (`32×32` `r=99` `#E0ECFF` / `#0F2D52`)**.
  - `M1`/`M2` (Meu Perfil, `2:2671`/`2:2730`): `390×64px`, `#F5F7F9`, `pad: 14px 20px`, sem borda, sombra `0 2px 6px rgba(15, 23, 42, 0.08)`; esquerda `Brand` (`30×30` + `"Navigators"`); direita **`MenuToggleBtn (☰)` (`44×44`)** para abrir `M2-Menu`.
  - `M3` (Aparência, `26:522`, instância de `Nav/MobileTopbar` `19:580`): `390×64px`, `#F5F7F9`, `pad: 10px 12px 10px 16px`, borda `1px #E5E7EB`, sem sombra; esquerda `NavigatorsMark` `30×30` + título contextual `"Aparência"`; direita **`MenuToggleBtn` (`44×44`)**.
  - **Regra de precedência (`AppShell`)**: superfície `#F5F7F9` única (`56px` em `M4` ou `64px` unificado), mantendo **`Brand` + `Avatar` (`32×32`)** nas telas operacionais (`Home`, `Evento`, `Playbook`, `Jogo`, `Elenco` — padrão `M4`) e trocando o slot direito pelo **`MenuToggleBtn (☰)` (`44×44`)** exclusivamente nas sub-rotas de **`/perfil/*`** (`M1`/`M2`/`M3`) para acionar o drawer de conta `M2-Menu`.
- **BottomNav Mobile (`M1` `19:111`, `M2` `19:137`, `M3` `26:593`, `M4` `2:2071`, `Nav/BottomNavStaff` `1094:6563`) — Consistente entre os frames**:
  - Container: `390×64px` (`+ env(safe-area-inset-bottom)` no web), fundo `#F5F7F9`, sem borda, sombra superior `0 -2px 8px rgba(15, 23, 42, 0.07)`, `pad: 8px 10px 12px 10px` (5 abas) ou `8px 8px 12px 8px` (7 abas), `gap: 4px`.
  - Abas (`NavTab`): **somente ícone (`0` textos visíveis)**, Lucide `24×24` (`stroke-width: 1.8px`), `h: 44px`, `r: 13px`, `pad: 8px 6px`, largura `71px` (Jogador/Pendente/Recusado, 5 abas) / `50px` (Staff ativo/Admin, **7 abas** com `Staff` antes de `Elenco`, `0` overflow em `390px`). Ativa: `#0F2D52` fill + `#FFFFFF`; inativa: transparente + `#374151`. Nome acessível obrigatório via `aria-label` / `sr-only`.

### 5.7. Componente `Alert` — Estilo InvoiceXpress (`COMPONENT_SET` `1053:900`)

Extraído ao vivo do DOM e das variáveis CSS Tailwind v4 do InvoiceXpress em produção (`/settings/api-key` — referência visual em `ref-invoicexpress-alert.png`, classe ao vivo `bg-yellow-50 dark:bg-yellow-900/20 border-l-4 border-yellow-400 dark:border-yellow-600 p-4 rounded-lg` com `flex items-start`, ícone `mt-1 mr-3` e `<p class="text-sm text-yellow-800 dark:text-yellow-300">`) e criado na Prateleira 6 (`19:608`) da Section `Componentes` (`19:280`):

- **Geometria e tipografia comuns às 4 variantes**:
  - Container: largura padrão desktop `560px` (`w-full` responsivo no web, altura automática com quebra natural de texto, sem truncamento), `padding: 16px` (`p-4`), `border-radius: 8px` (`rounded-lg`), **faixa esquerda `4px solid`** (`border-l-4`, `strokeAlign: INSIDE`, `0px` em topo/direita/base), **sem `box-shadow`**, layout horizontal `align-items: flex-start`, `gap: 12px` (`mr-3`).
  - Ícone: Lucide vetorial `16×16` (`stroke-width: 1.75`, `round` cap/join) dentro de wrapper `16×20` (`padding-top: 2px`) alinhado à 1ª linha de texto.
  - Texto: coluna vertical `flex: 1` (`gap: 2px`), título `Oxygen Bold 14px / 20px` + descrição `Oxygen Regular 14px / 20px` (ambos na cor `800` da família semântica).

| Variante (`Alert` `1053:900`) | Node ID | Origem dos tokens | Fundo (`50`) | Borda esquerda `4px` (`400`) | Ícone Lucide (`16×16`) & Cor | Texto (`800`) | Contraste (Texto / Ícone sobre fundo) |
| :--- | :---: | :--- | :---: | :---: | :--- | :---: | :---: |
| **`Variant=Info`** | `1053:865` | Derivada da escala `--color-blue-*` do InvoiceXpress | `#EFF6FF` (`blue-50`) | `#51A2FF` (`blue-400`) | `info` — `#155DFC` (`blue-600`) | `#193CB8` (`blue-800`) | `8.11:1` / `4.82:1` (WCAG AA/AAA) |
| **`Variant=Warning`** | `1053:874` | DOM ao vivo `/settings/api-key` (`yellow-50`/`400`/`800`); ícone ajustado 1 degrau de `yellow-600` (`#D08700`, `2.84:1`) para `yellow-700` para garantir AA | `#FEFCE8` (`yellow-50`) | `#FDC700` (`yellow-400`) | `triangle-alert` — `#A65F00` (`yellow-700`) | `#894B00` (`yellow-800`) | `6.61:1` / `4.77:1` (WCAG AA) |
| **`Variant=Error`** | `1053:883` | Derivada da escala `--color-red-*` do InvoiceXpress | `#FEF2F2` (`red-50`) | `#FF6467` (`red-400`) | `circle-x` — `#E7000B` (`red-600`) | `#9F0712` (`red-800`) | `7.64:1` / `4.36:1` (WCAG AA/AAA) |
| **`Variant=Success`** | `1053:892` | Derivada da escala `--color-green-*` do InvoiceXpress (`green-700` no ícone para folga AA acima de `3.08:1` do `green-600`) | `#F0FDF4` (`green-50`) | `#05DF72` (`green-400`) | `circle-check` — `#008236` (`green-700`) | `#016630` (`green-800`) | `6.81:1` / `4.72:1` (WCAG AA) |

- **Quando usar `Alert` (`1053:900`) vs. `Callout/OrientationBanner` (`19:619`)**:
  - **`Alert`**: padrão oficial para avisos operacionais, validações, erros de salvamento (`role="alert"`), confirmações de sucesso (`role="status"`) e alertas de segurança/atenção em qualquer tela (`Info`, `Warning`, `Error`, `Success`).
  - **`Callout/OrientationBanner` (`19:619`)**: mantido na biblioteca para notas fixas de orientação inline já instanciadas em fluxos de ajuda/onboarding (borda `1px` uniforme sem faixa lateral). Novos avisos semânticos devem usar `Alert`.

### 5.8. Controles Segmentados de Aparência e Escala `Tamanho do texto` (Estilo InvoiceXpress Preferências)

Extraído ao vivo de `/settings/preferences` do InvoiceXpress (`ref-invoicexpress-preferences.png`) e aplicado em `Control/ThemeSegmented` (`26:330`), `Control/TextSizeSegmented` (`1057:1006`), `Control/LanguageSegmented` (`1057:1010`), `Control/LanguageRegisterSegmented` (`1057:1032`), `Badge/ComingSoon` (`1057:1044`) e nas telas `D3` (`26:369`) e `M3` (`26:521`):

- **Anatomia do Trilho Segmentado (`flex items-center gap-0.5 bg-surface-strong rounded-lg p-1 w-full`)**:
  - **Trilho**: Light `#E7EAEE` (`--color-surface-strong`) / Dark `#2A3244`, `padding: 4px`, `gap: 2px`, `border-radius: 8px`, sem borda e sem sombra.
  - **Opção ativa (`bg-surface text-content rounded-md`)**: Light `#FFFFFF` + texto/ícone `#111827` (`Oxygen Bold 14px`), elevação sutil `0 1px 2px rgba(15, 23, 42, 0.08)`; Dark `#15181E` + texto/ícone `#E8EAEE`. `border-radius: 6px`, `min-height: 44px` (alvo de toque WCAG no Navs Playbook; altura total do trilho `52px`), `flex: 1`.
  - **Opção inativa (`text-content-muted hover:text-content`)**: transparente, Light `#6B7280` (hover `#111827`) / Dark `#868D9A` (hover `#E8EAEE`), `Oxygen Regular 14px`.
  - **Estado `Disabled` / `"Em breve"`** (`Idioma` `1057:1010` e `Registo de linguagem` `1057:1032`): `opacity: 0.65` (`disabled:opacity-50` + `cursor: not-allowed`), pílula inicial neutra `#FFFFFF` a `72%` sem sombra, acompanhada da etiqueta discreta `Badge/ComingSoon` (`1057:1044`: `"Em breve"`, `Oxygen Bold 11px`, `pad: 3px 8px`, `r: 999px`, Light `#E7EAEE` / `#4B5563`, Dark `#2A3244` / `#B6BCC7`) ao lado do título da seção.
  - **Card e Divisores**: card `#FFFFFF` (Dark `#222A38`), `r: 14px` desktop / `12px` mobile, `pad: 24px` desktop / `16px` mobile, divisores `1px` `#E3E7EC` (Light) / `#353C47` (Dark) entre as 6 seções. **Sem** botões de rodapé (`Guardar` / `Restaurar padrão`): toda escolha é aplicada e salva imediatamente neste aparelho.
- **Escala exata de `Tamanho do texto` (`html[data-font-size]`)**:
  - No InvoiceXpress em produção, o `html` base (`Normal`, sem atributo) usa `17.25px`, com regras explícitas `html[data-font-size="compact"] { font-size: 16px; }`, `html[data-font-size="large"] { font-size: 18.75px; }` e `html[data-font-size="xlarge"] { font-size: 20px; }` (razões `0.928×`, `1.000×`, `1.087×`, `1.159×`).
  - No **Navs Playbook (`apps/web`)**, para preservar o layout atual em **`Normal = 16px` (`100%`)** sem quebrar o grid existente e manter exatamente a mesma progressão perceptiva do InvoiceXpress:

| Nível (`Control/TextSizeSegmented` `1057:1006`) | Node ID | Atributo `html[data-font-size]` | InvoiceXpress ao vivo (`html`) | Navs Playbook (`apps/web` — `Normal = 16px`) | Tamanho do `"A"` no botão (Figma / CSS) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`Compacto`** | `1057:970` | `compact` | `16px` (`0.928×`) | **`14.5px`** (`90.625%`) | `11px` (`0.6875rem` / IX `text-2xs` `10px`) |
| **`Normal`** *(padrão)* | `1057:979` | *(ausente / `normal`)* | `17.25px` (`1.000×`) | **`16px`** (`100%`) | `13px` (`0.8125rem` / IX `text-xs` `12px`) |
| **`Grande`** | `1057:988` | `large` | `18.75px` (`1.087×`) | **`17.5px`** (`109.375%`) | `15px` (`0.9375rem` / IX `text-sm` `14px`) |
| **`Extra grande`** | `1057:997` | `xlarge` | `20px` (`1.159×`) | **`19px`** (`118.75%`) | `18px` (`1.125rem` / IX `text-base` `16px`) |

### 5.9. Componente `Tooltip` — Estilo InvoiceXpress (`COMPONENT_SET` `1063:1489`)

Primitiva de overlay alinhada ao estilo real do InvoiceXpress (`/settings/preferences`), criada na Prateleira 6 (`19:608`) da Section `Componentes` (`19:280`) para paridade 1:1 com o `<Tooltip>` implementado em `apps/web` (`2610d36`):

- **Tokens Light / Dark**:
  - **Light Mode**: fundo `#404040` (`rgb(64, 64, 64)`), texto `#FFFFFF`, sem borda (`stroke: none`), `cornerRadius: 4px`.
  - **Dark Mode**: fundo `#334155`, texto `#F8FAFC`, borda `1px solid rgba(255, 255, 255, 0.14)`.
- **Geometria, Tipografia & Seta**:
  - `padding: 8px 12px`, `maxWidth: 220px`, `clipsContent: false`.
  - Sombra: `DROP_SHADOW` `0 2px 8px rgba(0, 0, 0, 0.15)`.
  - Tipografia: `Oxygen Regular 12px`, `line-height: 18px`, alinhamento centralizado (`CENTER`).
  - Seta / Caret: quadrado `8×8px` rotacionado `45°` no mesmo fill do fundo (`#404040` Light / `#334155` Dark), posicionado absolutamente (`ABSOLUTE`) e centralizado na borda voltada ao alvo (`top`/`bottom`/`left`/`right`).
- **4 Variantes (`Tooltip` `1063:1489`)**:
  - `Placement=Top` (`1063:1477`): `"Tamanho do texto: Grande"` (seta na borda inferior).
  - `Placement=Bottom` (`1063:1480`): `"Abrir menu da conta"` (seta na borda superior).
  - `Placement=Right` (`1063:1483`): `"Home"` (seta na borda esquerda — referência da sidebar colapsada).
  - `Placement=Left` (`1063:1486`): `"WR — Aguardando validação"` (seta na borda direita).
- **Superfícies de aplicação no app**: `Aparência` (opções de tema, idioma, tamanho do texto e registo), `DescribedBadge` (descritivo completo das pílulas de indisponibilidade), `Posições`, `PhoneCountrySelect`, sidebar desktop colapsada (`icon-only`), mobile `BottomNav` e `TopBar`.
