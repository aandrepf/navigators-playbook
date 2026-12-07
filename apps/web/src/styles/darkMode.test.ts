import { describe, expect, it } from 'vitest'

async function loadIndexCss(): Promise<string> {
  const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as {
    readFileSync: (path: string, encoding: 'utf8') => string
  }
  const path = (await import(/* @vite-ignore */ ['node', 'path'].join(':'))) as {
    resolve: (...segments: string[]) => string
  }
  return fs.readFileSync(path.resolve(processCwd(), 'src/index.css'), 'utf8').replaceAll('\r\n', '\n')
}

function processCwd(): string {
  const proc = Reflect.get(globalThis, 'process') as { cwd: () => string }
  return proc.cwd()
}

const INDEX_CSS = await loadIndexCss()

function extractRuleBlock(selectorSnippet: string): string {
  const start = INDEX_CSS.indexOf(selectorSnippet)
  if (start === -1) {
    throw new Error(`Selector not found in index.css: ${selectorSnippet}`)
  }
  const openBrace = INDEX_CSS.indexOf('{', start)
  let depth = 0
  for (let i = openBrace; i < INDEX_CSS.length; i++) {
    if (INDEX_CSS[i] === '{') depth += 1
    if (INDEX_CSS[i] === '}') {
      depth -= 1
      if (depth === 0) {
        return INDEX_CSS.slice(start, i + 1)
      }
    }
  }
  throw new Error(`Unclosed CSS block for selector: ${selectorSnippet}`)
}

describe('index.css Dark Mode cascade and semantic tokens', () => {
  it('places no :root block after [data-theme="dark"]', () => {
    const darkBlockStart = INDEX_CSS.indexOf("[data-theme='dark'],\n.dark {")
    expect(darkBlockStart).toBeGreaterThan(-1)

    const rootMatches = Array.from(INDEX_CSS.matchAll(/(?:^|\n):root(?:\s*,|\s*\{)/g))
    expect(rootMatches).toHaveLength(1)
    expect(rootMatches[0]?.index).toBeLessThan(darkBlockStart)
  })

  it('defines critical semantic and dark badge tokens inside [data-theme="dark"]', () => {
    const darkBlock = extractRuleBlock("[data-theme='dark'],\n.dark {")
    const requiredTokens = [
      '--background:',
      '--card:',
      '--foreground:',
      '--ix-card-bg:',
      '--ix-card-border:',
      '--link-fg:',
      '--brand-text:',
      '--brand-accent-border:',
      '--profile-readonly-fg:',
      '--color-accent-new-fg:',
      '--color-status-available:',
      '--color-status-unavailable:',
      '--color-status-injured:',
      '--color-status-retired:',
      '--color-unit-offense:',
      '--color-unit-defense:',
      '--color-unit-st:',
      '--badge-available-bg:',
      '--badge-unavailable-bg:',
      '--badge-unavailable-pending-bg:',
      '--badge-unavailable-unjustified-bg:',
      '--badge-injured-bg:',
      '--badge-retired-bg:',
      '--badge-pos-approved-bg:',
      '--badge-pos-pending-bg:',
      '--badge-unit-offense-bg:',
      '--badge-unit-defense-bg:',
      '--badge-unit-st-bg:',
      '--seg-track-bg:',
      '--seg-active-bg:',
      '--coming-soon-bg:',
      '--tooltip-bg:',
      '--tooltip-fg:',
    ]
    for (const token of requiredTokens) {
      expect(darkBlock).toContain(token)
    }
  })

  it('defines html[data-font-size] root scale rules for compact, large and xlarge', () => {
    expect(extractRuleBlock('html {')).toContain('font-size: 16px;')
    expect(extractRuleBlock("html[data-font-size='compact'] {")).toContain('font-size: 14.5px;')
    expect(extractRuleBlock("html[data-font-size='large'] {")).toContain('font-size: 17.5px;')
    expect(extractRuleBlock("html[data-font-size='xlarge'] {")).toContain('font-size: 19px;')
    expect(extractRuleBlock('}\n\nbody {')).toContain('font-size: 1rem;')
  })

  it('uses var(--ix-card-bg) on main cards and never forces #ffffff in dark mode', () => {
    const rosterStatusCard = extractRuleBlock('.roster-status-card {')
    const rosterRow = extractRuleBlock(".roster-row[data-slot='card'],")
    const profileMain = extractRuleBlock('.ui-card.profile-main-container {')

    for (const block of [rosterStatusCard, rosterRow, profileMain]) {
      expect(block).toContain('background: var(--ix-card-bg);')
      expect(block).not.toMatch(/background:\s*#fff/i)
    }

    expect(INDEX_CSS).not.toMatch(
      /\[data-theme='dark'\][^{]*\{[^}]*background:\s*#(?:fff|ffffff)\b/i,
    )
  })

  it('never repeats light-mode pastel badge hexes inside [data-theme="dark"] badge rules', () => {
    const darkBadgeRules = Array.from(
      INDEX_CSS.matchAll(/\[data-theme='dark'\][^{]*\.ui-badge[^{]*\{[^}]*\}/g),
    ).map((m) => m[0])

    const lightPastelHexes = [
      '#dcfce7',
      '#fff085',
      '#dbeafe',
      '#ffedd5',
      '#fee2e2',
      '#e7eaee',
      '#d3f8e4',
      '#fef3c7',
      '#e0f2fe',
      '#f3e8ff',
    ]

    for (const rule of darkBadgeRules) {
      for (const hex of lightPastelHexes) {
        expect(rule.toLowerCase()).not.toContain(hex)
      }
    }
  })

  it('inherits currentColor on badge status/pending icons', () => {
    for (const cls of [
      '.pending-clock--status {',
      '.pending-clock--position {',
      '.status-mark--justificada {',
      '.status-mark--injustificada {',
    ]) {
      expect(extractRuleBlock(cls)).toContain('color: currentColor;')
    }
  })

  it('uses --link-fg / --brand-text instead of dark navy --club-primary on links and accents', () => {
    expect(extractRuleBlock('.roster-status-back {')).toContain('color: var(--link-fg);')
    expect(extractRuleBlock(".fullwidth-menu-row[aria-current='true'] {")).toContain(
      'color: var(--link-fg);',
    )
    expect(extractRuleBlock(".ui-btn[data-variant='link'] {")).toContain('color: var(--link-fg);')
    expect(extractRuleBlock('.position-hint {')).toContain('color: var(--brand-text);')
    expect(extractRuleBlock('.gameplan-order-num {')).toContain('color: var(--brand-text);')
  })

  it('preserves Light Mode card white background and Figma light badge tokens', () => {
    const lightBlock = extractRuleBlock(":root,\n[data-theme='light'] {")
    expect(lightBlock).toContain('--ix-card-bg: #ffffff;')
    expect(lightBlock).toContain('--badge-available-bg: #dcfce7;')
    expect(lightBlock).toContain('--badge-pos-approved-bg: #d3f8e4;')
    expect(lightBlock).toContain('--badge-pos-pending-bg: #fef3c7;')
  })
})
