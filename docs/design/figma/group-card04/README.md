# Card 04 — Agrupar frames em Sections (Figma)

Script de plugin local que organiza os layers de **primeiro nível** da página
`Card 04 — Elenco e Perfil` em `SECTION`s semânticas, **preservando as posições
no canvas**.

## Estado aplicado (2026-12-01)

O agrupamento **já foi aplicado** no arquivo `Navs Playbook`, página `0:1`
(`Card 04 — Elenco e Perfil`), através do runtime `window.figma` da aba do
Figma aberta no navegador do Orca (`orca eval --page …`). Resultado verificado
por leitura independente do canvas:

| SECTION | Node | Filhos | Bounds absolutos |
| :--- | :--- | :--- | :--- |
| **Login** | `19:3` | 6 | `(-4580, -80)` 4610 × 2044 |
| **Painel do Usuário** | `19:4` | 9 | `(-80, -80)` 4600 × 2044 |

Todos os 15 frames ficaram dentro de uma `SECTION`, nenhum permaneceu solto no
primeiro nível, e cada frame manteve exatamente sua posição original
(`D0-A` em `-4500,0` … `M5` em `2200,1040`; desvio `0,0` em todos).

Este README e o `code.js` continuam válidos como versão reexecutável do mesmo
agrupamento em outra página/arquivo.

## Por que este script existe

A organização precisa ser feita dentro do Figma. A API REST do Figma é somente
leitura para estrutura de arquivo, então criar `SECTION`/`GROUP` exige um plugin
rodando no editor (Figma Desktop ou navegador com o arquivo aberto).

## Como rodar

1. Abra o arquivo **Navs Playbook** no Figma Desktop.
2. Vá em `Plugins → Development → Import plugin from manifest…`.
3. Selecione `docs/design/figma/group-card04/manifest.json`.
4. Abra a página **Card 04 — Elenco e Perfil**.
5. Rode `Plugins → Development → Card 04 — Agrupar frames em Sections`.

## O que ele cria

| SECTION | Frames esperados |
| :--- | :--- |
| **Login** | `D0-A`, `D0-B`, `D0-C`, `M0-A`, `M0-B`, `M0-C` |
| **Painel do Usuário** | `D1`, `D2`, `D3`, `M1`, `M2`, `M2-Menu`, `M3`, `M4`, `M5` |

Para subdividir o painel em `Painel do Usuário — Meu Perfil` e
`Painel do Usuário — Elenco`, basta editar a constante `SECTIONS` no topo de
`code.js` e redistribuir os nomes entre as duas listas.

## Comportamento

- Casa cada frame por **nome exato ou prefixo seguido de separador**
  (`D0-A`, `D0-A — Login`, `D0-A: ...`), priorizando a especificação mais longa
  (`M2-Menu` antes de `M2`).
- Cria a `SECTION` envolvendo os frames com `80px` de padding, então move cada
  frame para dentro dela restaurando a posição absoluta — **nada muda de lugar
  no canvas**.
- É **idempotente**: se a `SECTION` já existir, ela é reutilizada e apenas os
  frames ainda soltos são movidos.
- Imprime no console do plugin o relatório por frame (`movido`,
  `já estava no grupo`, `não encontrado`).
