import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Alert } from './alert'

describe('Alert', () => {
  it('defaults to info variant and role="note"', () => {
    render(<Alert>Nota informativa</Alert>)

    const alert = screen.getByRole('note')
    expect(alert).toHaveAttribute('data-slot', 'alert')
    expect(alert).toHaveAttribute('data-variant', 'info')
    expect(alert).toHaveClass('ui-alert')
    expect(alert.querySelector('[data-slot="alert-title"]')).toBeNull()
    expect(alert.querySelector('[data-slot="alert-body"]')).toHaveTextContent('Nota informativa')
  })

  it.each([
    ['info', 'note', 'info'],
    ['warning', 'alert', 'triangle-alert'],
    ['error', 'alert', 'circle-x'],
    ['success', 'status', 'circle-check'],
  ] as const)(
    'renders %s variant with default role=%s and Lucide %s icon',
    (variant, expectedRole, expectedIcon) => {
      render(
        <Alert variant={variant} title="Título do aviso">
          Corpo da mensagem
        </Alert>,
      )

      const alert = screen.getByRole(expectedRole)
      expect(alert).toHaveAttribute('data-slot', 'alert')
      expect(alert).toHaveAttribute('data-variant', variant)

      const title = alert.querySelector('[data-slot="alert-title"]')
      const body = alert.querySelector('[data-slot="alert-body"]')
      expect(title).toHaveTextContent('Título do aviso')
      expect(body).toHaveTextContent('Corpo da mensagem')

      const iconWrapper = alert.querySelector('[data-slot="alert-icon"]')
      expect(iconWrapper).toHaveAttribute('aria-hidden', 'true')

      const svg = iconWrapper?.querySelector('svg')
      expect(svg).toBeInTheDocument()
      expect(svg).toHaveAttribute('data-slot', 'icon')
      expect(svg).toHaveAttribute('data-icon', expectedIcon)
      expect(svg).toHaveAttribute('width', '16')
      expect(svg).toHaveAttribute('height', '16')
      expect(svg).toHaveAttribute('stroke-width', '1.75')
      expect(svg).toHaveAttribute('aria-hidden', 'true')
    },
  )

  it('supports overriding role, aria-live, className and HTML attributes', () => {
    render(
      <Alert
        variant="info"
        role="status"
        aria-live="polite"
        className="custom-alert"
        data-testid="custom-alert"
      >
        Atualizado
      </Alert>,
    )

    const alert = screen.getByTestId('custom-alert')
    expect(alert).toHaveAttribute('role', 'status')
    expect(alert).toHaveAttribute('aria-live', 'polite')
    expect(alert).toHaveClass('ui-alert', 'custom-alert')
  })
})
