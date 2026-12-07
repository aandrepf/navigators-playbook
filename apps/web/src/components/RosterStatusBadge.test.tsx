import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

  it('renders Indisponível with a clock when unavailabilityType is null or omitted', () => {
    const { rerender } = render(
      <RosterStatusBadge status="indisponivel" unavailabilityType={null} />,
    )

    const expectPendingClock = () => {
      const clock = screen.getByRole('img', { name: 'Aguardando análise' })
      const badge = clock.closest('[data-slot="badge"]')
      expect(badge).toHaveAttribute('data-variant', 'unavailable')
      expect(badge).toHaveAttribute('data-subvariant', 'pendente')
      expect(badge).toHaveTextContent(/^Indisponível$/)
      expect(badge?.textContent ?? '').not.toMatch(/Aguardando análise/)
      expect(clock).toHaveAttribute('data-icon', 'clock')
      expect(clock).toHaveAttribute('aria-label', 'Aguardando análise')
      expect(clock).toHaveAttribute('width', '16')
      expect(clock).toHaveAttribute('height', '16')
      expect(clock).toHaveAttribute('stroke-width', '1.5')
      expect(clock).toHaveClass('pending-clock--status')
      expect(badge?.querySelector('.pending-label')).toBeInTheDocument()
    }

    expectPendingClock()
    rerender(<RosterStatusBadge status="indisponivel" />)
    expectPendingClock()
  })

  it.each([
    ['justificada', 'Justificada', 'circle-check', 'status-mark--justificada'],
    ['injustificada', 'Injustificada', 'circle-x', 'status-mark--injustificada'],
  ] as const)(
    'renders Indisponível with a %s icon',
    (unavailabilityType, accessibleName, icon, toneClass) => {
      render(<RosterStatusBadge status="indisponivel" unavailabilityType={unavailabilityType} />)

      const mark = screen.getByRole('img', { name: accessibleName })
      const badge = mark.closest('[data-slot="badge"]')
      expect(badge).toHaveAttribute('data-variant', 'unavailable')
      expect(badge).toHaveAttribute('data-subvariant', unavailabilityType)
      expect(badge).toHaveClass('roster-status-badge')
      expect(badge).toHaveTextContent(/^Indisponível$/)
      expect(badge?.textContent ?? '').not.toMatch(new RegExp(accessibleName))
      expect(badge?.textContent ?? '').not.toMatch(GLYPHS)
      expect(mark).toHaveAttribute('data-icon', icon)
      expect(mark).toHaveAttribute('aria-label', accessibleName)
      expect(mark).toHaveAttribute('width', '16')
      expect(mark).toHaveAttribute('height', '16')
      expect(mark).toHaveAttribute('stroke-width', '1.5')
      expect(mark).toHaveClass(toneClass)
      expect(badge?.querySelector('.pending-label')).toBeInTheDocument()
    },
  )

  it('shows return date when injured', () => {
    render(<RosterStatusBadge status="lesionado" returnDate="30/11" />)
    expect(screen.getByText(/30\/11/i)).toBeInTheDocument()
  })

  it('shows the full description on hover and focus, then hides it', async () => {
    const user = userEvent.setup()
    const cases = [
      [null, 'Indisponível (Aguardando análise)'],
      ['justificada', 'Indisponível (Justificada)'],
      ['injustificada', 'Indisponível (Injustificada)'],
    ] as const

    for (const [unavailabilityType, description] of cases) {
      const { unmount } = render(
        <RosterStatusBadge status="indisponivel" unavailabilityType={unavailabilityType} />,
      )
      const badge = screen.getByText('Indisponível').closest('[data-slot="badge"]')
      expect(badge).toBeTruthy()
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

      await user.hover(badge!)
      const tooltip = screen.getByRole('tooltip')
      expect(tooltip).toHaveTextContent(description)
      expect(badge?.querySelector('.pending-label__text')).toHaveTextContent(/^Indisponível$/)

      await user.unhover(badge!)
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

      await user.tab()
      expect(badge).toHaveFocus()
      expect(screen.getByRole('tooltip')).toHaveTextContent(description)
      await user.click(document.body)
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
      unmount()
    }
  })

  it.each([
    ['disponivel', 'Disponível'],
    ['lesionado', 'Lesionado'],
    ['reformado', 'Reformado'],
  ] as const)('does not open a popover for %s', async (status, label) => {
    const user = userEvent.setup()
    render(<RosterStatusBadge status={status} />)
    const badge = screen.getByText(label)
    await user.hover(badge)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(badge).not.toHaveAttribute('tabindex')
  })
})
