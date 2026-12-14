# Fluxo 5: Aprovação de Staff, Subpapéis, Transferência e Revogação (`docs/design/flows/aprovacao-staff.md`)

## 1. Visão Geral

Garante que ninguém ganhe acesso de edição ao playbook nem visualização de dados restritos (**justificativas** de ausência e detalhes de **status do elenco** / lesões) apenas se declarando **staff** no cadastro (ADR-0005, ADR-0007). Conforme decisão consolidada na **OQ-07**, o cadastro como staff **não** seleciona subpapel no onboarding: toda conta criada como staff nasce no estado **pendente** sem subpapel, aguardando definição de um **Admin** ou **Head Coach** na tela **`Staff`** (`/staff`, grupo **`TIME`**, acima de **`Elenco`**).

Após a aprovação, **Admin** ou **Head Coach** administram os subpapéis exclusivos (`Coordenador Ofensivo`, `Coordenador Defensivo`), alternam o subpapel acumulável de **coordenador de special teams**, realizam a **transferência direta de Head Coach** ou revogam o papel de staff devolvendo a conta ao papel de **jogador** sem apagá-la.

Histórias do spec atendidas: `7`, `8`, `9`, `10`, `29`, `30`, `31`, `33`, `71`, `75`, `76`.

---

## 2. Diagrama do Fluxo Passo a Passo

```text
[Usuário se cadastra escolhendo Papel = STAFF (sem escolha de subpapel — OQ-07 / ADR-0007)]
        │
        ▼
[Estado do Usuário: PENDENTE (História 10 / ADR-0005)]
   - O usuário vê a tela bloqueante informativa (5 destinos de navegação sem grupo TIME):
     "Seu cadastro como Staff está pendente — aguardando definição de um Admin ou Head Coach."
   - Não tem acesso a justificativas, status do elenco restrito, aba Staff, aba Elenco nem edição do playbook.
   - Sistema dispara Web Push (e e-mail fallback) para Admin / Head Coach (História 71).
        │
        ▼
[Admin ou Head Coach abre o App -> Card dinâmico na Home (pendingCount > 0) OU Tela /staff (grupo TIME, acima de Elenco)]
   - Visualiza a seção "Cadastros de Staff Pendentes":
     • Nome e Avatar
     • E-mail verificado
     • Data e hora da solicitação no fuso Europe/Lisbon
     • Botões [Recusar] e [Aprovar] (44×44px)
   - Regra de proteção: ninguém pode aprovar ou recusar o próprio cadastro.
        │
        ├──► Decisão A: ADMIN OU HEAD COACH TOCA EM [RECUSAR] -> Confirma no Dialog (História 9)
        │       - Modal exibe aviso explícito de que o usuário não terá acesso de staff
        │       - Estado de aprovação passa para 'recusado'
        │       - Conta permanece bloqueada na Opção A (OQ-03 encerrada):
        │         exibe "Solicitação de staff recusada", explicação de acesso não aprovado,
        │         e botões "Falar com o staff" e "Sair da conta" (sem abas Staff/Elenco)
        │
        └──► Decisão B: ADMIN OU HEAD COACH TOCA EM [APROVAR] (História 9)
                - Estado de aprovação passa para 'ativo' (inicialmente sem subpapel exclusivo)
                - O novo membro do staff passa a ver os 7 destinos de navegação (incluindo Staff acima de Elenco)
                - Permissões de edição no Playbook seguem os subpapéis atribuídos em /staff:
                  • Head Coach / Admin -> edita qualquer unidade (História 33)
                  • Coordenador Ofensivo -> edita Ofensiva (História 29)
                  • Coordenador Defensivo -> edita Defesa (História 30)
                  • Coordenador de Special Teams -> edita Special teams (História 31)
                  • Staff ativo sem subpapel -> lê o playbook e vê /staff em modo somente leitura
        │
        ▼
[Administração Contínua em /staff (Exclusivo Admin e Head Coach)]
   ├─► Atribuir / Remover Subpapel Exclusivo:
   │     - Dropdown: Nenhum | Coordenador Ofensivo | Coordenador Defensivo
   │     - Se o subpapel exclusivo já estiver ocupado por outro membro, API retorna 409
   │       e a UI exibe Alert Variant=Error explicativo sem alterar os dados
   │
   ├─► Alternar Coordenador de Special Teams (História 10):
   │     - Switch acessível (48×44px) acumulável com qualquer outro subpapel
   │     - Libera criação/edição de jogadas da unidade Special teams mantendo o subpapel anterior
   │
   ├─► Transferir Head Coach (Transferência Direta):
   │     - Botão "Transferir Head Coach" no cartão de outro membro do staff ativo
   │     - Modal de confirmação explica que o titular atual deixará de ser Head Coach
   │       e passará o subpapel ao selecionado, mantendo seu papel de staff e eventual
   │       Coordenador de Special Teams
   │
   └─► Revogar Papel de Staff (História 75):
         - Botão "Revogar staff" + modal de confirmação explícita
         - Conta volta ao papel 'jogador' sem ser apagada, perdendo acesso às abas
           Staff e Elenco, à edição do playbook e às justificativas de ausência
         - Protegido/oculto para si mesmo, contas Admin e o único Head Coach
           (exige transferir Head Coach antes de revogar)
```

---

## 3. Estados e Segurança

- **Transparência no Estado Pendente**: a tela de espera informa que o cadastro aguarda definição de um **Admin ou Head Coach**, oferecendo botões `"Falar com o staff"` e `"Sair da conta"`.
- **Recusa Bloqueante (Opção A — `OQ-03`)**: contas recusadas **não** são convertidas automaticamente para jogador; permanecem com tela dedicada *"Solicitação de staff recusada"* e sem acesso às áreas restritas.
- **Confirmação em Ações Administrativas**: `Recusar`, `Transferir Head Coach` e `Revogar staff` exigem confirmação explícita em `Dialog/ConfirmStaffAction` (`1094:7530`) descrevendo o impacto exato da operação.
- **Acesso Somente Leitura para Staff Não-HC**: membros do staff ativos que não sejam `Head Coach` nem `Admin` acessam `/staff` apenas para consultar a lista de **Membros do Staff Ativos**, sem visualizar a fila de pendentes nem controles administrativos.
- **Fuso Horário**: carimbos de solicitação pendente são exibidos em **`Europe/Lisbon`** (`DD/MM/AAAA às HH:mm`).
