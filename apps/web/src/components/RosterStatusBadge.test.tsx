import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RosterStatusBadge } from './RosterStatusBadge'

const GLYPHS = /[\u2713\u0021\u002B\u2014]/u

function expectPlainPill(badge: HTMLElement, label: string) {
  expect(badge).toHaveClass('roster-status-badge')
  expect(badge).toHaveTextContent(label)
  expect(badge.textContent?.replace(/\s+/g, ' ').trim()).toBe(label)
  expect(badge.textContent ?? '').not.toMatch(GLYPHS)
  expect(badge.querySelector('svg')).toBeNull()
}

describe('RosterStatusBadge', () => {
  it.each([
    ['disponivel', 'Disponível', 'available'],
    ['lesionado', 'Lesionado', 'injured'],
    ['reformado', 'Reformado', 'retired'],
  ] as const)('renders %s status badge', (status, label, variant) => {
    render(<RosterStatusBadge status={status} />)

    const badge = screen.getByText(label)
    expect(badge).toHaveAttribute('data-slot', 'badge')
    expect(badge).toHaveAttribute('data-variant', variant)
    expect(badge).toHaveTextContent(label)
    expectPlainPill(badge, label)
  })

  it('renders Indisponível (Aguardando análise) when unavailabilityType is null or omitted', () => {
    render(<RosterStatusBadge status="indisponivel" unavailabilityType={null} />)

    const badge = screen.getByText('Indisponível (Aguardando análise)')
    expect(badge).toHaveAttribute('data-slot', 'badge')
    expect(badge).toHaveAttribute('data-variant', 'unavailable')
    expect(badge).toHaveAttribute('data-subvariant', 'pendente')
    expectPlainPill(badge, 'Indisponível (Aguardando análise)')
  })

  it('renders Indisponível (Justificada) when unavailabilityType is justificada', () => {
    render(<RosterStatusBadge status="indisponivel" unavailabilityType="justificada" />)

    const badge = screen.getByText('Indisponível (Justificada)')
    expect(badge).toHaveAttribute('data-slot', 'badge')
    expect(badge).toHaveAttribute('data-variant', 'unavailable')
    expect(badge).toHaveAttribute('data-subvariant', 'justificada')
    expectPlainPill(badge, 'Indisponível (Justificada)')
  })

  it('renders Indisponível (Injustificada) when unavailabilityType is injustificada', () => {
    render(<RosterStatusBadge status="indisponivel" unavailabilityType="injustificada" />)

    const badge = screen.getByText('Indisponível (Injustificada)')
    expect(badge).toHaveAttribute('data-slot', 'badge')
    expect(badge).toHaveAttribute('data-variant', 'unavailable')
    expect(badge).toHaveAttribute('data-subvariant', 'injustificada')
    expectPlainPill(badge, 'Indisponível (Injustificada)')
  })

  it('shows return date when injured', () => {
    render(<RosterStatusBadge status="lesionado" returnDate="30/11" />)
    expect(screen.getByText(/30\/11/i)).toBeInTheDocument()
  })
})
