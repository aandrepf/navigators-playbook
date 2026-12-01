/**
 * Card 04 — Elenco e Perfil
 * Agrupa os layers/frames de primeiro nível em SECTIONs semânticas,
 * preservando as posições no canvas.
 *
 * Como usar:
 *   Figma Desktop → Plugins → Development → Import plugin from manifest… → manifest.json
 *   Abra o arquivo e a página 'Card 04 — Elenco e Perfil' e rode o plugin.
 *
 * O script é idempotente: se a SECTION já existir, ela é reutilizada e só os
 * frames que ainda estiverem soltos são movidos para dentro.
 */

// ---------------------------------------------------------------------------
// Configuração — ajuste aqui se algum frame tiver nome diferente.
// O casamento é feito por prefixo exato seguido de separador (espaço, "—", "-", ":").
// ---------------------------------------------------------------------------
const PAGE_NAME = 'Card 04 — Elenco e Perfil';

const SECTIONS = [
  {
    name: 'Login',
    frames: ['D0-A', 'D0-B', 'D0-C', 'M0-A', 'M0-B', 'M0-C'],
  },
  {
    // O painel já está subdividido no arquivo (2026-12-01). D3 e M3 foram
    // removidos por completo junto com a modal "Companheiros do Elenco".
    name: 'Painel do Usuário — Meu Perfil',
    frames: ['D2', 'M1', 'M2', 'M2-Menu'],
  },
  {
    name: 'Painel do Usuário — Elenco',
    frames: ['D1', 'M4', 'M5'],
  },
];

const SECTION_PADDING = 80; // espaço entre a borda da section e os frames
const SECTION_GAP = 160; // espaço mínimo entre sections criadas

// ---------------------------------------------------------------------------

function normalize(value) {
  return (value || '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** true se `layerName` é "SPEC" ou começa com "SPEC" seguido de separador. */
function matchesSpec(layerName, spec) {
  const name = normalize(layerName);
  const target = normalize(spec);
  if (name.toLowerCase() === target.toLowerCase()) return true;
  const re = new RegExp('^' + escapeRegExp(target) + '(?=$|[\\s\\-–—:_·|(])', 'i');
  return re.test(name);
}

function findPage() {
  const wanted = normalize(PAGE_NAME).toLowerCase();
  return (
    figma.root.children.find((p) => normalize(p.name).toLowerCase() === wanted) ||
    figma.root.children.find((p) => normalize(p.name).toLowerCase().includes('card 04')) ||
    null
  );
}

/** Cria (ou reutiliza) a section e devolve { section, created }. */
function ensureSection(page, name, bounds) {
  const existing = page.children.find(
    (n) => n.type === 'SECTION' && normalize(n.name).toLowerCase() === name.toLowerCase(),
  );
  if (existing) return { section: existing, created: false };

  const section = figma.createSection();
  section.name = name;
  section.x = bounds.x;
  section.y = bounds.y;
  try {
    section.resizeWithoutConstraints(bounds.width, bounds.height);
  } catch (error) {
    // Alguns builds aceitam apenas resize(); mantém o tamanho padrão se falhar.
    try {
      section.resize(bounds.width, bounds.height);
    } catch (ignored) {
      /* section cresce ao receber os filhos */
    }
  }
  page.appendChild(section);
  return { section, created: true };
}

/** Move o filho para dentro da section mantendo a posição absoluta. */
function moveIntoSection(section, child, absolute) {
  section.appendChild(child);
  child.x = absolute.x - section.x;
  child.y = absolute.y - section.y;
}

async function main() {
  await figma.loadAllPagesAsync();

  const page = findPage();
  if (!page) {
    figma.notify('Página "Card 04 — Elenco e Perfil" não encontrada.', { error: true });
    figma.closePlugin();
    return;
  }

  const topLevel = page.children.filter(
    (n) => n.type === 'FRAME' || n.type === 'GROUP' || n.type === 'COMPONENT' || n.type === 'SECTION',
  );

  const used = new Set(); // ids já alocados por alguma section desta configuração
  const report = [];

  for (const config of SECTIONS) {
    const targets = [];

    // Especificações mais longas primeiro (M2-Menu antes de M2).
    const specs = [...config.frames].sort((a, b) => b.length - a.length);

    for (const spec of specs) {
      const candidates = topLevel
        .filter((node) => !used.has(node.id))
        .filter((node) => node.type !== 'SECTION')
        .filter((node) => matchesSpec(node.name, spec))
        .sort((a, b) => normalize(a.name).length - normalize(b.name).length);

      // Prefere o candidato cujo nome é exatamente o spec.
      const exact = candidates.find(
        (n) => normalize(n.name).toLowerCase() === normalize(spec).toLowerCase(),
      );
      const chosen = exact || candidates[0];
      if (!chosen) {
        report.push({ section: config.name, frame: spec, status: 'não encontrado' });
        continue;
      }
      used.add(chosen.id);
      targets.push({ node: chosen, spec });
    }

    if (targets.length === 0) {
      report.push({ section: config.name, frame: '(nenhum)', status: 'section não criada' });
      continue;
    }

    // Bounding box absoluto antes de mover.
    const boxes = targets.map(({ node, spec }) => {
      const box = node.absoluteBoundingBox;
      if (!box) throw new Error('Frame sem absoluteBoundingBox: ' + node.name);
      return { node, spec, box };
    });

    const minX = Math.min(...boxes.map((b) => b.box.x)) - SECTION_PADDING;
    const minY = Math.min(...boxes.map((b) => b.box.y)) - SECTION_PADDING;
    const maxX = Math.max(...boxes.map((b) => b.box.x + b.box.width)) + SECTION_PADDING;
    const maxY = Math.max(...boxes.map((b) => b.box.y + b.box.height)) + SECTION_PADDING;

    const existing = page.children.find(
      (n) => n.type === 'SECTION' && normalize(n.name).toLowerCase() === config.name.toLowerCase(),
    );

    let section;
    let created = false;
    if (existing) {
      section = existing;
      // Garante que a section já existente cubra os novos filhos.
      const r = section.absoluteBoundingBox;
      const x0 = Math.min(r.x, minX);
      const y0 = Math.min(r.y, minY);
      const x1 = Math.max(r.x + r.width, maxX);
      const y1 = Math.max(r.y + r.height, maxY);
      section.x = x0;
      section.y = y0;
      try {
        section.resizeWithoutConstraints(x1 - x0, y1 - y0);
      } catch (ignored) {
        /* mantém tamanho */
      }
    } else {
      const result = ensureSection(page, config.name, {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      });
      section = result.section;
      created = result.created;
    }

    for (const { node, box, spec } of boxes) {
      if (node.parent && node.parent.id === section.id) {
        report.push({ section: config.name, frame: node.name, status: 'já estava no grupo (' + spec + ')' });
        continue;
      }
      moveIntoSection(section, node, box);
      report.push({
        section: config.name,
        frame: node.name,
        status: (created ? 'section criada — ' : 'section existente — ') + 'movido',
      });
    }

    // Alinha a section ao redor dos filhos reais (inclui frames que já estavam nela).
    try {
      const r = section.absoluteBoundingBox;
      const kids = section.children.map((c) => c.absoluteBoundingBox).filter(Boolean);
      if (kids.length > 0) {
        const kx0 = Math.min(...kids.map((b) => b.x)) - SECTION_PADDING;
        const ky0 = Math.min(...kids.map((b) => b.y)) - SECTION_PADDING;
        const kx1 = Math.max(...kids.map((b) => b.x + b.width)) + SECTION_PADDING;
        const ky1 = Math.max(...kids.map((b) => b.y + b.height)) + SECTION_PADDING;
        section.x = kx0;
        section.y = ky0;
        section.resizeWithoutConstraints(kx1 - kx0, ky1 - ky0);
        // Reposiciona os filhos para manter a posição absoluta após o resize/movimento.
        for (const child of section.children) {
          const abs = child.absoluteBoundingBox;
          if (!abs) continue;
          child.x = abs.x - section.x;
          child.y = abs.y - section.y;
        }
      }
      void r;
    } catch (ignored) {
      /* geometria é best-effort */
    }
  }

  const summary = SECTIONS.map((config) => {
    const section = page.children.find(
      (n) => n.type === 'SECTION' && normalize(n.name).toLowerCase() === config.name.toLowerCase(),
    );
    const count = section ? section.children.length : 0;
    return config.name + ': ' + count + ' frame(s)';
  }).join(' | ');

  console.log('== Card 04 — agrupamento concluído ==');
  console.log(summary);
  for (const line of report) {
    console.log('[' + line.section + '] ' + line.frame + ' → ' + line.status);
  }

  figma.notify('Agrupamento concluído — ' + summary, { timeout: 6000 });
  figma.closePlugin();
}

main().catch((error) => {
  console.error(error);
  figma.notify('Falha ao agrupar: ' + (error && error.message ? error.message : String(error)), {
    error: true,
    timeout: 10000,
  });
  figma.closePlugin();
});
