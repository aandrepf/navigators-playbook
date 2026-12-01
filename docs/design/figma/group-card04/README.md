# Card 04 — Agrupar frames em Sections (Figma)

Script de plugin local que organiza os layers de **primeiro nível** da página
`Card 04 — Elenco e Perfil` em `SECTION`s semânticas, **preservando as posições
no canvas**.

## Estado aplicado (2026-12-01, atualizado após a remoção da modal)

O agrupamento **já foi aplicado** no arquivo `Navs Playbook`, página `0:1`
(`Card 04 — Elenco e Perfil`), via `orca eval --page …` com a API do plugin
disponível na aba do Figma. Estado atual verificado por leitura independente:

| SECTION (primeiro nível) | Node | Membros | Bounds absolutos |
| :--- | :--- | :--- | :--- |
| **Login** | `19:3` | `D0-A`, `D0-B`, `D0-C`, `M0-A`, `M0-B`, `M0-C` | `(-4530, 40)` 4510 × 2043 |
| **Painel do Usuário — Meu Perfil** | `19:11` | `D2`, `M1`, `M2`, `M2-Menu` | `(-4577, 2434)` 2956 × 1040 |
| **Painel do Usuário — Elenco** | `19:12` | `D1`, `M4`, `M5` | `(-1441, 2434)` 2426 × 1040 |

Os 13 frames restantes estão todos dentro de uma `SECTION`, sem frames soltos no
primeiro nível, todas com 40 px de folga em relação aos filhos e sem
sobreposição entre si. O canvas foi reorganizado manualmente (os quadros ficaram
em uma única fileira por section e as sections de painel passaram a ser de
primeiro nível, sem o antigo agrupador `Painéis`); os bounds acima são um
retrato da leitura de 2026-12-01 e mudam se o canvas for reorganizado de novo.

### Modal de Companheiros do Elenco removida (2026-12-01)

Por decisão do usuário, a modal **“Companheiros do Elenco”** foi removida por
completo do Meu Perfil, sem link de substituição:

- quadros `D3` (`2:1514`) e `M3` (`2:1879`) apagados — `D3` era duplicata exata
  de `D2` + `ModalBackdrop`, e `M3` continha apenas a modal;
- gatilhos removidos: `Trigger: Ver companheiros do elenco` em `D2` (`2:1447`),
  `M1` (`2:2699`) e `M2` (`2:2758`), `SubNavItem: Companheiros do elenco` na
  sidebar de `D2` (`2:2606`) e `FullWidthRow: Companheiros do elenco` no
  `M2-Menu` (`2:2824`), com os espaços fechados pelo auto-layout.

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
| **Painel do Usuário — Meu Perfil** | `D2`, `M1`, `M2`, `M2-Menu` |
| **Painel do Usuário — Elenco** | `D1`, `M4`, `M5` |

As duas seções de painel já existem no arquivo; a constante `SECTIONS` no topo
de `code.js` reflete exatamente essa divisão atual.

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
