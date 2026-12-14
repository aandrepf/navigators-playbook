# Tela 1: Home (`docs/design/screens/home.md`)

## 1. Objetivo

Ser o painel imediato de ação do membro do time ao abrir o app no celular ou no desktop: mostrar o que exige resposta urgente (**presença** no próximo treino ou **marcação** de disponibilidade no próximo jogo), destacar as **jogadas** visíveis que receberam atualização desde o último estudo (selo de novidade) e apresentar, uma única vez, o convite de instalação do PWA na tela inicial para habilitar notificações Web Push. Para **Head Coach** e **Admin**, exibe card dinâmico de alerta quando houver cadastros de staff **pendentes** (`pendingCount > 0`), direcionando diretamente para **`/staff`**.

Histórias do spec atendidas: `8`, `9`, `36`, `45`, `46`, `47`, `58`, `66`, `67`, `68`, `69`, `74`, `76`.

---

## 2. Hierarquia Visual e Layout

### Mobile (`320px–767px`) — Coluna única empilhada por urgência
1. **Cabeçalho compacto fixo**: Nome do time, saudação curta com papel/unidades do usuário (ex.: `WR / KR • Ofensiva & Special teams`) e indicador de status do elenco do próprio jogador (`Disponível`).
2. **Card Dinâmico de Pendências de Staff (`Card/PendingStaffHomeAlert`, exclusivo Head Coach / Admin quando `pendingCount > 0`)**: faixa lateral amarela (`#FDC700`), contagem exata (`"N cadastros de staff pendentes de aprovação"`), descrição curta e botão primário `"Revisar em Staff"` (`44px` de altura) levando para **`/staff`**.
3. **Banner de Instalação PWA e Web Push (condicional, exibido 1 vez)**: Cartão de destaque dispensável explicando como instalar na tela inicial (iOS/Android) e botão de gesto para ativar notificações push.
4. **Bloco 1 — Pendências de Resposta (Prioridade Máxima)**:
   - Cartão do próximo **evento** (treino ou jogo) ainda sem resposta ou cujo prazo está aberto, com cronômetro/data limite (`Europe/Lisbon`, ex.: `Prazo: Sex, 15/11 às 20:00`) e botões de ação rápida de `44px` de altura mínima: `Vou` (confirma em 1 toque) e `Não vou` (abre gaveta de **justificativa** obrigatória).
5. **Bloco 2 — Novidades do Playbook**:
   - Lista das **jogadas** visíveis para o usuário cuja versão atual é posterior ao último registro de estudo (`play_read`), exibindo o selo `NOVO`, emblema de **unidade**, **formação**, **situação** e versão (`v3`).
6. **Bloco 3 — Próximos Eventos na Agenda**:
   - Lista cronológica dos próximos treinos e jogos com o estado atual da resposta do jogador (`Confirmado: Vou`, `Ausente: Não vou`, `Sem resposta` ou `Evento cancelado`).

### Desktop (`>= 1024px`) — Grade de 12 colunas com navegação lateral esquerda (ícone + rótulo)

> No mobile, o footer de navegação mostra **somente o ícone** de cada destino: **5 abas** para jogador/pendente/recusado (`Home`, `Evento`, `Playbook`, `Jogo`, `Perfil` — `71×44px`) e **7 abas** para staff aprovado e admin (`Home`, `Evento`, `Playbook`, `Jogo`, **`Staff`**, `Elenco`, `Perfil` — `50×44px` cada, `0` overflow em `390px`), com alvo `>= 44×44px` e o destino atual destacado; o rótulo fica em texto `sr-only`.
- **Card Dinâmico no Topo (`pendingCount > 0`, Head Coach / Admin)**: instância de `Card/PendingStaffHomeAlert` (`1094:7531`, `D7-home-pending` `1094:11185` / `M7-home-pending` `1094:11282`) com botão **`"Revisar em Staff"`** levando para **`/staff`**.
- **Coluna Principal (7 colunas)**: Pendências de resposta + Agenda de próximos eventos (com barra de progresso de respostas consolidadas se o usuário for staff).
- **Coluna Secundária (5 colunas)**: Novidades do playbook + Banner de Web Push.

---

## 3. Estados da Tela e dos Componentes

| Estado | Comportamento visual e acessível |
| :--- | :--- |
| **Carregando (`loading`)** | Exibe 3 cartões skeleton pulsantes (`aria-busy="true"`, `aria-label="Carregando painel inicial"`) mantendo a estrutura dos blocos de Próximo Evento e Novidades do Playbook para evitar Cumulative Layout Shift (CLS). |
| **Vazio (`empty`)** | Quando não há eventos futuros nem novidades no playbook: exibe ilustração tática discreta, título `"Tudo em dia com o time"`, subtítulo `"Você respondeu a todos os eventos e estudou todas as jogadas atualizadas da sua unidade."` e botão secundário `"Revisar Playbook"`. |
| **Erro (`error`)** | Em falha de rede ao carregar o resumo: exibe banner com `role="alert"`, ícone `⚠`, texto `"Não foi possível atualizar os próximos eventos e novidades do playbook."` e botão `"Tentar novamente"` (`min-height: 44px`). |
| **Sucesso (`default`)** | Ao confirmar `"Vou"` diretamente na Home: o botão entra em estado `loading` (`"Confirmando..."`), muda para o emblema `"✓ Presença confirmada"` (ou `"✓ Marcação: Disponível"`) e anuncia a mudança via `aria-live="polite"`. |
| **Componentes em Foco / Desabilitado** | Botões `Vou` / `Não vou` exibem anel `--color-focus-ring` (`#FACC15`) no foco por teclado. Quando o prazo do evento venceu, os botões ficam `disabled` com rótulo `"Prazo encerrado em 14/11 às 19:00 — fale com o staff se precisar alterar"`. |

---

## 4. Variação por Papel e Subpapel

- **Jogador**:
  - Vê seus próximos eventos com botões rápidos de resposta (**presença** para treino, **marcação** para jogo).
  - Vê apenas **jogadas** com selo de novidade que pertençam às suas unidades ou que tenham sido liberadas para sua unidade, além de todas as jogadas de **special teams** (ADR-0006).
  - Vê atalho para o **game plan** publicado do próximo jogo.
- **Staff (Coordenadores e Staff ativo sem permissão de Admin nem subpapel Head Coach)**:
  - Nos cartões de próximos eventos, vê o resumo consolidado em tempo real: `32 Confirmados • 4 Ausentes • 9 Sem resposta` e botão `"Ver consolidado"`.
  - Possui atalho rápido `"+ Novo evento"` e `"+ Nova jogada"` (habilitado caso tenha subpapel de edição).
  - **Não** vê o card dinâmico de aprovações pendentes (exclusivo de Head Coach e Admin).
- **Staff — Head Coach e Admin**:
  - Além da visão de staff acima, quando **`pendingCount > 0`** vê no topo o card dinâmico **`Card/PendingStaffHomeAlert`**: `"N cadastros de staff pendentes de aprovação"` com botão **`"Revisar em Staff"`** levando para **`/staff`** (histórias 9, 76). Quando `pendingCount === 0`, o card não é renderizado.
- **Staff — Pendente (aguardando aprovação de Admin ou Head Coach)**:
  - Vê tela bloqueante explicativa (ADR-0005, ADR-0007, OQ-07 — sem menção a subpapel auto-declarado): *"Seu cadastro como Staff está pendente de aprovação por um Admin ou Head Coach. Você receberá uma notificação assim que o acesso for liberado."*, com botões `"Falar com o staff"` e `"Sair da conta"`, sem grupo `TIME` (`Staff`/`Elenco`) e sem expor playbooks restritos, status de lesão nem justificativas.
- **Staff — Recusado (Opção A — `OQ-03` encerrada, frames `D7-recusado` `1094:11071` / `M7-recusado` `1094:11137`)**:
  - Vê tela bloqueante dedicada: selo `"Solicitação recusada"`, título **`"Solicitação de staff recusada"`**, explicação de que o acesso de staff não foi aprovado por um Head Coach ou Admin, e dois botões acionáveis `>= 44px`: **`"Falar com o staff"`** e **`"Sair da conta"`** (sem auto-conversão para jogador e sem abas `Staff` e `Elenco`).

---

## 5. O que NÃO aparece para Jogador

1. **Grupo `TIME` (`Staff` e `Elenco`)** na barra de navegação inferior (mobile) ou lateral (desktop).
2. **Card de fila de aprovação de staff pendente** (exclusivo de Head Coach e Admin).
3. **Contadores detalhados de ausentes com justificativa** e lista nominal de quem ainda não respondeu com botão de cobrança.
4. **Botões de criação de evento (`+ Novo evento`) ou criação de jogada (`+ Nova jogada`)**.
5. **Jogadas de unidades às quais o jogador não pertence** e que não foram explicitamente liberadas para a unidade dele (exceto special teams, que é sempre visível para todo o time).
