# Tela 6: Perfil (`docs/design/screens/perfil.md`)

## 1. Objetivo

Permitir que qualquer membro do time gerencie seus próprios dados e preferências de uso: para o **jogador**, consultar como seu **status do elenco** está registrado pelo staff, visualizar e corrigir suas **unidades** (`Ofensiva`, `Defesa` ou `Ambas`) e suas **posições** (múltiplas); para **jogador e staff**, controlar quais **notificações** recebe por Web Push (com aviso de instalação na tela inicial e e-mail como fallback), entrar em contato com o staff quando não consegue responder a um evento, **sair da conta** em aparelho compartilhado ou **apagar a própria conta**.

Histórias do spec atendidas: `4`, `5`, `6`, `11`, `12`, `20`, `72`, `73`, `74`, `78`, `79`.

> **Decisão de produto (2026-12-01)**: a consulta à lista de companheiros foi **removida por completo** do Perfil — não existe mais modal, gaveta nem link de substituição. Companheiros do elenco passam a ser acessados **apenas** pela tela **Elenco** (`screens/elenco.md`). Com isso, as histórias `13` e `14` deixam de ser atendidas para o jogador (a aba Elenco continua exclusiva do staff); ver `OPEN-QUESTIONS.md`.

---

## 2. Hierarquia Visual e Layout

> **Tipografia**: Toda a tela e o sistema utilizam a família tipográfica **`Oxygen`** (pesos `Regular 400` e `Bold 700`), padrão visual do InvoiceXpress adotado no design do Navs Playbook.

### Mobile (`320px–767px`) — Cartões Temáticos Empilhados, Botão Externo `"Guardar"` e Footer Somente Ícone

> O rodapé mobile usa navegação **somente por ícone** (Home, Evento, Playbook, Jogo, Perfil), com `>= 44×44px` por aba e **Perfil** destacado em pílula `#0F2D52`; o rótulo permanece apenas como nome acessível (`aria-label`/`sr-only`).
1. **Cartão Principal de Perfil (`ProfileMainContainer`) — Dados no Elenco + Posições em Campo**:
   - **Seção 1 — Dados no elenco (Somente Leitura — História 20 + Indisponibilidade pelo Jogador — Card 05)**:
     - Exibe em destaque e em modo somente leitura o **status do elenco** atual atribuído pelo staff (`Badge/RosterStatus` `19:518`, estilo InvoiceXpress sem borda, `Oxygen Regular 16/24`, sombra dupla): `Disponível`, `Indisponível` + `circle-check` (Justificada), `Indisponível` + `circle-x` (Injustificada), `Indisponível` + `clock` (Aguardando análise), `Lesionado` (com data prevista de retorno) ou `Reformado`.
     - Quando o status for `indisponivel`, exibe em bloco informativo somente leitura (`UnavailabilityReasonBox`) o **motivo informado pelo jogador** (privado: visível apenas ao próprio jogador e ao staff) e eventual observação registrada pelo staff.
     - **Ação do jogador — `"Informar indisponibilidade"`** (`Button Secondary`, `min-height: 44px`, presente em `D2` `71:308` e `M2` `71:318`): exibida apenas para `papel === 'jogador'` quando o status atual é `disponivel` ou `indisponivel` (bloqueada/oculta quando `lesionado` ou `reformado`, pois são condições geridas exclusivamente pelo staff). Ao acionar, abre **`Dialog/ReportUnavailability`** (`71:234`):
       - Título `"Informar indisponibilidade"`;
       - Campo obrigatório **`Motivo da indisponibilidade`** (`Input/Textarea` `71:194`, até 500 caracteres);
       - Nota explicando que ao enviar o status entra como **`Indisponível`** com o relógio, até o staff classificar como **`Justificada`** ou **`Injustificada`** (o jogador não classifica o tipo nem volta sozinho para `disponivel`). No Figma a frase é `Seu status entrará como Indisponível` mais o `clock` `996:705`, e a linha seguinte `para classificação do staff como Justificada ou Injustificada.` permanece;
       - Rodapé com botões **`Cancelar`** (`Secondary`) e **`Enviar indisponibilidade`** (`Primary`).
     - Campos em leitura: Nome completo, e-mail verificado (`✓ Confirmado`), **papel** (`Jogador` ou `Staff`, com seus **subpapéis** ativos quando staff) e **unidades liberadas** derivadas das posições aprovadas (`Ofensiva`, `Defesa` e `Special teams` aberta a todo o time).
     - **Campo editável — `Telefone` (`Control/PhoneField` `1063:1441` — visível para Jogador e Staff / Head Coach)**:
       - Posicionado na identidade da conta (`Dados no elenco`), imediatamente após os campos somente leitura (`D2` instância `1063:1444` `Layout=Desktop`; `M2` instância `1063:1460` `Layout=Mobile`), disponível para **todos os papéis** (Jogador, Staff e Head Coach — ao contrário de status do elenco, unidades e posições, que são exclusivos de jogador).
       - **Seletor de prefixo por país**: trigger branco editável (`min-height: 44px`, `r: 12px`, `1px #D1D5DB`) pré-preenchido com **`+351`** e bandeira vetorial **`Flag/PT`** (`18×13px`, `r: 2px`, borda sutil `0.5px rgba(0,0,0,0.12)`) + ícone Lucide `chevron-down` (`14×14`), podendo ser alterado para outros países com bandeiras vetoriais de referência (`Flag/PT` `+351`, `Flag/BR` `+55`, `Flag/ES` `+34`, `Flag/US` `+1`, `Flag/GB` `+44`, `Flag/FR` `+33`).
       - **Campo numérico editável**: inicialmente **vazio** quando não há telefone cadastrado, exibindo apenas placeholder discreto `"912 345 678"` (`#9CA3AF`, fundo `#FFFFFF`, `1px #D1D5DB`, `min-height: 44px`, `Oxygen Regular 14px` no desktop e `16px` no mobile para evitar auto-zoom no iOS — nunca estilo readonly cinza).
       - **Botão primário dedicado `"Salvar contacto telefónico"`**: `Button / Variant=Primary` (`#0F2D52`, `#FFFFFF`, `Oxygen Bold 14px`, `min-height: 44px`, `r: 12px`, sombra InvoiceXpress, texto em linha única). No desktop (`D2`, `Layout=Desktop` `1063:1408`), fica na **mesma linha horizontal** `[Prefixo +351] [Input vazio (fill)] [Salvar contacto telefónico (hug)]` (`gap: 10px`); no mobile (`M2`, `Layout=Mobile` `1063:1424`), fica na **segunda linha em largura total** abaixo de `[Prefixo +351] [Input vazio (fill)]` (`gap: 8px` / `10px`).
       - **Persistência e feedback acessível**: ao acionar `"Salvar contacto telefónico"`, persiste o prefixo + número na conta e anuncia sucesso via `role="status"` / `aria-live="polite"` (ex.: `"Contacto telefónico salvo com sucesso."`) ou erro de validação/rede via `role="alert"`.
   - **Seção 2 — Posições em campo (Editável pelo Jogador — Histórias 4, 5, 6, 7, 8)**:
     - Pílulas de estado de validação das posições atuais (`Badge/PositionPill` `19:534`, mesmo chrome das badges InvoiceXpress): apenas a sigla em `Status=Aprovada` (`WR`, `#D3F8E4` / `#065F46`, sem ícone/glifo) e a sigla com o ícone Lucide `clock` em `Status=Pendente` (`CB` + `clock` `16×16` `1.5px`, `#FEF3C7` / `#92400E`).
     - **Quebra das badges**: a fileira que contém as badges usa auto layout horizontal com `wrap`. No mobile as pílulas podem ir para a linha de baixo. No desktop só quebram se não couberem na largura útil. `gap` mínimo de `8px` entre badges, na horizontal e na vertical. `clip content` fica desligado na fileira e no cartão, para a sombra e o texto não serem cortados. A badge continua hug: não estica, não usa ellipsis e não reduz a fonte. O texto inteiro fica visível.
     - `M2` `ValidationPills` `2:2762`: largura `306`, `gap` `8`, `clip` desligado, exibindo lado a lado `WR` (`696:681`, `59×32`) e `CB` + relógio (`696:684`, `75×32`). O cartão `ProfileMainContainer` `2:2741` também está com `clip` desligado.
     - `D2` `CurrentPositionsStatus` `2:1473`: largura `442`, `gap` `8`, `clip` desligado, exibindo `WR` (`690:679`, `59×32`) e `CB` + relógio (`690:682`, `75×32`) na mesma linha. A seção `2:1468` também está com `clip` desligado.
     - `M1` `Section1Header` `2:2683`: uma só pílula curta `Disponível` (`684:687`, `108×32`) cabe na linha de `318px`, com `clip` desligado.
     - `M2-Menu` `2:2791` não tem badge de status nem pílula de posição. O meta `WR, CB` (`2:2821`, alinhado a `Nav/FullWidthMenuRow` `19:603`) é texto compacto da linha de menu.
     - Seletor múltiplo de **Posições** (chips selecionáveis com `min-height: 44px` e `aria-pressed="true|false"`):
       - Ofensiva: `QB`, `RB`, `FB`, `WR`, `TE`, `OL (LT/LG/C/RG/RT)`
       - Defesa: `DL (DE/DT/NT)`, `LB (MLB/OLB)`, `CB`, `S (FS/SS)`
       - Special teams: `K`, `P`, `LS`, `KR/PR`, `Gunner` (atribuídas pelo staff; `Special teams` é sempre aberta a todo o time).
2. **Linha de Salvamento Geral Fora do Card (`ProfileExternalSaveRow`)**:
   - Posicionada **abaixo e por fora** do `ProfileMainContainer` (`ProfileExternalSaveRow`, alinhada à direita).
   - Contém o botão primário **`"Guardar"`** (`min-height: 44px`, fonte `Oxygen Bold 700`), que atua como salvamento geral das alterações de Meu Perfil (como seleção/solicitação de posições e preferências editáveis) sem ficar preso dentro de uma subseção do card.
3. **Cartão de Notificações Web Push e E-mail (Histórias 72, 73, 74)**:
   - Indicador do estado do dispositivo atual:
     - Se ainda não instalado como PWA na tela inicial (especialmente iOS): banner informativo `"Para receber notificações push no celular, instale o app na tela inicial"` com botão `"Como instalar na tela inicial"`.
     - Botão de gesto explícito: `"Ativar notificações push neste aparelho"`.
   - Chaves (`role="switch"`, `min-height: 44px`) para controlar quais avisos receber:
     - `Jogada atualizada no meu playbook` (história 67)
     - `Novo evento criado que exige resposta` (história 68)
     - `Lembrete antes do prazo de resposta vencer` (história 69)
     - *(Exclusivo Staff)* `Jogador respondeu ou justificou ausência em evento` (história 70)
     - *(Exclusivo Head Coach)* `Novo cadastro de staff aguardando aprovação` (história 71)
   - Nota sobre rede de segurança: `"Quando o Web Push não estiver disponível no seu aparelho, os avisos importantes serão enviados por e-mail."` (história 73).
4. **Cartão de Suporte e Canal com o Staff (História 78)**:
   - Bloco `"Não conseguiu responder a um evento ou precisa falar com o staff?"` com campo de mensagem curta / assunto e botão `"Enviar mensagem ao staff"`.
5. **Cartão / Seção de Acesso Rápido (Passkey — WebAuthn / Card 03)**:
   - Permite cadastrar uma credencial biométrica/dispositivo (`WebAuthn`) para login sem senha na tela de entrada (`"Entrar com Passkey"`).
   - Ação: **`"Ativar Passkey neste aparelho"`** (`min-height: 44px`).
   - Lista as passkeys já cadastradas na conta do usuário (identificação do aparelho/chave e data de registro) com botão **`"Remover"`** por item e feedback acessível (`role="status"` ao ativar/remover ou `role="alert"` em falha/cancelamento).
6. **Subtela / Opção `Aparência` (`M2-Menu` → `M3` `26:521` / `D2` → `D3` `26:369` — Estilo InvoiceXpress Preferências)**:
   - **Acesso no menu do Perfil**:
     - No mobile (`M2-Menu`), linha **`Aparência`** (`FullWidthRow: Aparência`, `26:364`, meta `"Sistema ›"`) na seção `PERFIL`, logo abaixo de `Posições em campo`, abrindo **`M3`** (`390×1219`) com `MobileTopbar`, `ContentArea` empilhado em 1 coluna e `BottomNav (Jogador • 5 abas)` **somente ícone `24×24`, `0` nós `TEXT`** (`Perfil` ativo `#0F2D52`).
     - No desktop (`D2`), item **`Aparência`** (`SubNavItem: Aparência`, `26:362`) no grupo `PERFIL` da `AccountSubSidebar`, abrindo **`D3`** (`1440×1117`) com `Aparência` ativo em `#0F2D52`.
   - **Aplicação imediata e escopo local (sem botões de rodapé)**: todas as preferências ativas são **aplicadas e guardadas imediatamente neste aparelho** ao selecionar a opção ou informar uma cor/HEX válida. Os botões externos `"Guardar"` e `"Restaurar padrão"` foram **removidos por completo** de `D3` e `M3`. Subtítulo da página: `"Personalize o idioma, tema, tamanho do texto e cores do clube. As alterações são aplicadas e guardadas neste aparelho."`
   - **6 Seções dentro do card principal (`AppearanceMainContainer` `#FFFFFF`, separadas por divisores `1px #E3E7EC`)**:
     1. **Idioma** *(desabilitado — etiqueta discreta `"Em breve"` `Badge/ComingSoon` `1057:1044`)*: descrição `"Idioma da aplicação e dos documentos."` + controle segmentado `Control/LanguageSegmented` (`1057:1010`, `PT` / `EN` / `ES` em estado `disabled`, sem interação nesta versão).
     2. **Tema** *(ativo — aplicação imediata)*: descrição `"Escolha entre o tema claro, o padrão do sistema ou o tema escuro."` + controle segmentado `Control/ThemeSegmented` (`26:330`, estilo trilho InvoiceXpress `#E7EAEE` com pílula ativa `#FFFFFF`, `h=52px` / alvos `44px`, ícones Lucide `sun`, `monitor`, `moon`) com 3 opções: **`Light`**, **`Sistema`** (padrão) e **`Dark`**.
     3. **Tamanho do texto** *(ativo — aplicação imediata)*: descrição `"Ajuste o tamanho do texto em toda a aplicação."` + controle segmentado `Control/TextSizeSegmented` (`1057:1006`, 4 níveis com `"A"` em escala progressiva `11px` / `13px` / `15px` / `18px`): **`Compacto`** (`14.5px`), **`Normal`** (`16px` padrão), **`Grande`** (`17.5px`) e **`Extra grande`** (`19px`), aplicados via `html[data-font-size]`.
     4. **Registo de linguagem** *(desabilitado — etiqueta discreta `"Em breve"` `Badge/ComingSoon` `1057:1044`)*: descrição `"Alterne entre a linguagem clássica e a simples."` + controle segmentado `Control/LanguageRegisterSegmented` (`1057:1032`, ícones Lucide `book-open` `"Clássica"` e `message-circle` `"Simples"` em estado `disabled`).
     5. **Cor do clube** *(ativo — aplicação imediata)*: descrição `"As cores escolhidas são aplicadas e guardadas imediatamente neste aparelho."` + dois campos `Control/ColorPickerField` (`26:347`) lado a lado no desktop (`D3`) e empilhados no mobile (`M3`), cada um combinando swatch clicável `44×44px` + input HEX sincronizado (`min-height: 44px`, `font-size: 16px` no mobile): **Cor Primária** (padrão `#0F2D52`) e **Cor Secundária** (padrão `#EAB308`).
     6. **Pré-visualização**: descrição `"Veja em tempo real como o tema, o tamanho do texto e as cores do clube ficam na interface."` + cartão `Card/AppearancePreview` (`26:350`) refletindo ao vivo o tema, o tamanho do texto e as cores `--club-primary` / `--club-secondary`.
7. **Cartão / Seção de Sessão e Privacidade (Histórias 11, 12, 79)**:
   - Informação de sessão persistente (`"Você permanece conectado entre visitas neste aparelho"` — história 12).
   - Ação secundária `"Sair da conta"` / `"Terminar sessão"` (para uso em aparelho compartilhado — história 11).
   - Zona de perigo delimitada: ação destrutiva `"Apagar minha conta"` / `"Limpar / Apagar Conta"` que abre diálogo de confirmação exigindo digitar `APAGAR` antes da exclusão definitiva (história 79).

### Desktop (`>= 1024px`) — Sidebar Colapsável (`D2` / `D3`), Sub-navegação de Conta e `ProfileMainContainer`
- **Navegação Lateral Principal (`Sidebar`) e Animação de Colapso (padrão InvoiceXpress)**:
  - Fora de `/perfil`, a sidebar principal fica expandida (`~220px`, 5 itens para jogador/pendente/recusado / 7 para staff ativo/admin com `Staff` acima de `Elenco` no grupo `TIME`, cada um com **ícone Lucide `20×20` + rótulo `Oxygen 14px`**) e exibe a sombra lateral direita (`3px 0 6px rgba(0, 0, 0, 0.5)`).
  - **Ao entrar em `/perfil` (`D2` / `D3`)**: a sidebar principal colapsa suavemente de **`~220px`** (com rótulos) para trilho **icon-only (`~75px`)** em **`500ms cubic-bezier(0.4, 0, 0.2, 1)`** sem sombra direita, enquanto o menu extra (**`AccountSubSidebar`**) assume a sombra lateral (`3px 0 6px rgba(0, 0, 0, 0.5)`) e desliza junto à esquerda acompanhando o encolhimento do trilho principal.
  - **Ao sair de `/perfil`**: o menu extra (`AccountSubSidebar`) fecha e a sidebar principal volta a expandir para `~220px` com rótulos em **`500ms cubic-bezier(0.4, 0, 0.2, 1)`** (com duração reduzida sob `prefers-reduced-motion: reduce`).
- **Coluna / Sub-sidebar de Conta (`AccountSubSidebar`)**: assume a sombra direita (`3px 0 6px rgba(0, 0, 0, 0.5)`) com atalhos de `PERFIL` (`Meu Perfil`, `Posições em campo`, `Aparência`), `SEGURANÇA & ACESSO RÁPIDO` (`Passkeys (Biometria)` com status e ação `+ Ativar Passkey neste aparelho`) e `CONTA` (`Terminar sessão`, `Limpar / Apagar Conta`), além de preferências de Notificação e Canal de Contato com o Staff.
- **Estilo de Inputs e Botões (`InvoiceXpress`)**:
  - **Inputs**: `min-height: 44px`, `border-radius: 12px`, padding `10px 20px`, `#FFFFFF` / borda `1px #D1D5DB`, foco com halo suave `0 0 8px #C0C1C4` (sem anel grosso escuro), e campos somente leitura / desabilitados com fill sólido `#E7EAEE`, borda `1px #E3E7EC`, texto `#6B7280` e **`opacity: 1`**.
  - **Botão `"Guardar"` (`ProfileExternalSaveRow`)**: `min-height: 44px`, `border-radius: 12px`, padding `12px 24px`, `Oxygen Bold 14px`, sombra `drop-shadow(0 3px 1px rgba(0, 0, 0, 0.15))`. Enquanto não houver alterações pendentes (`disabled`), usa fill sólido **`#E7EAEE`** + texto **`#6B7280`** com **`opacity: 1`** (nunca lavado) mantendo a sombra; ao editar qualquer campo, habilita no estado `Primary` (`--club-primary` `#0F2D52` + texto `#FFFFFF`).
- **Área Principal de Conteúdo (`ContentArea`)**:
  - Em **`Meu Perfil` (`D2` `2:1403`, `1440×960`)**:
    1. `PageHeader` (`Meu Perfil` — `"Consulte seu registro no elenco e gerencie suas posições e acesso"`).
    2. `ProfileMainContainer` (card branco com `Dados no elenco`, incluindo o campo editável **`Telefone`** `Control/PhoneField` `1063:1444` em linha horizontal logo após `Papel`/`Unidades liberadas`, e a seção `Posições em campo` com chips de posição).
    3. `ProfileExternalSaveRow` posicionada **abaixo e por fora** do `ProfileMainContainer`, alinhada à direita, contendo o botão primário **`"Guardar"`** para salvamento geral.
  - Em **`Aparência` (`D3` `26:369`, `1440×1117`)**:
    1. `PageHeader` (`Aparência` — `"Personalize o idioma, tema, tamanho do texto e cores do clube. As alterações são aplicadas e guardadas neste aparelho."`).
    2. `AppearanceMainContainer` (card branco com as 6 seções separadas por divisores `1px #E3E7EC`: **Idioma** `Em breve`, **Tema** `Light`/`Sistema`/`Dark`, **Tamanho do texto** `Compacto`/`Normal`/`Grande`/`Extra grande`, **Registo de linguagem** `Em breve`, **Cor do clube** Primária + Secundária lado a lado e **Pré-visualização**).
    3. **Sem rodapé de botões** (`Guardar` e `Restaurar padrão` removidos): toda alteração válida é aplicada e persistida imediatamente no dispositivo.

---

## 3. Estados da Tela e dos Componentes

| Estado | Comportamento visual e acessível |
| :--- | :--- |
| **Carregando (`loading`)** | Skeleton para o cartão de identidade, chips de posição e chaves de notificação (`aria-busy="true"`). |
| **Vazio (`empty`)** | 1) **Telefone sem número cadastrado**: prefixo pré-selecionado em `+351` (`Flag/PT`), campo numérico vazio com placeholder `"912 345 678"`.<br>2) **Jogador sem posições**: destaca o cartão de Unidades e Posições com borda de atenção (`--color-accent-new`) e mensagem `"Selecione pelo menos uma unidade e uma posição para personalizar seu playbook."` |
| **Erro (`error`)** | 1) **Telefone inválido ou falha ao salvar**: destaca o input com `aria-invalid="true"` (borda `#DC2626`) e anuncia alerta `role="alert"` (`"Informe um número de telefone válido antes de salvar."` ou falha de rede).<br>2) Tentativa de salvar sem nenhuma posição selecionada: alerta `role="alert"` (`"Escolha ao menos uma posição antes de salvar."`).<br>3) Permissão de Web Push negada no navegador: exibe instrução passo a passo para reabilitar nas configurações do navegador e confirma que o fallback por e-mail está ativo.<br>4) **Aparência — HEX inválido**: ao digitar um código fora do padrão `#RRGGBB` no campo de Cor Primária ou Secundária, destaca o input com `aria-invalid="true"` (borda `#DC2626`), exibe `<FieldError role="alert">` (`"Informe uma cor hexadecimal válida no formato #RRGGBB."`) e preserva a última cor válida aplicada na pré-visualização até a digitação de um HEX válido. |
| **Sucesso (`default`)** | 1) **Telefone**: ao acionar `"Salvar contacto telefónico"`, persiste o prefixo + número e anuncia `"Contacto telefónico salvo com sucesso."` em `role="status"` / `aria-live="polite"`.<br>2) **Posições**: banner `"Suas unidades e posições foram atualizadas. O Playbook já reflete sua escolha."` (`aria-live="polite"`).<br>3) **Aparência**: toda seleção de Tema, Tamanho do texto ou Cor do clube válida é aplicada e salva imediatamente neste aparelho, anunciada de forma discreta em `role="status"` / `aria-live="polite"`. |

---

## 4. Variação por Papel e Subpapel

- **Jogador**:
  - Visualiza seu próprio **status do elenco** em modo leitura (história 20) e edita seu **Telefone** (`Control/PhoneField`, prefixo `+351` por bandeira + `"Salvar contacto telefónico"`).
  - Edita livremente suas **unidades** (`Ofensiva`, `Defesa` ou `Ambas`) e suas **posições** múltiplas (histórias 4, 5, 6).
  - **Não** consulta companheiros pelo Perfil: a consulta ao elenco (posições, unidades e status dos companheiros) existe apenas na tela **Elenco**, exclusiva do staff.
  - Configura as 3 preferências de notificação de jogador.
- **Staff (Coordenadores e Head Coach)**:
  - Visualiza seu papel `Staff` e seus **subpapéis** ativos (`Head Coach`, `Coordenador Ofensivo`, `Coordenador Defensivo`, `Coordenador de Special Teams`) e edita seu **Telefone** (`Control/PhoneField`, mesmo bloco de identidade da conta).
  - Configura também as notificações exclusivas de staff (respostas/justificativas de eventos e, para head coach, novos cadastros de staff pendentes — histórias 70, 71).

---

## 5. O que NÃO aparece para Jogador

1. **Controles para editar o próprio status do elenco** (o jogador vê seu status do elenco no perfil em modo somente leitura; apenas o staff pode alterá-lo na tela Elenco — histórias 15, 20).
2. **Chaves de notificação exclusivas do staff** (`"Receber push quando um jogador justifica ausência"` e `"Receber push quando um cadastro de staff aguarda aprovação"` — histórias 70, 71).
3. **Seletor administrativo de subpapéis do staff**.
4. **Qualquer acesso à lista de companheiros do elenco** (botão "Ver companheiros do elenco", modal, gaveta ou entrada de sub-navegação): removido por completo do Perfil em 2026-12-01.
