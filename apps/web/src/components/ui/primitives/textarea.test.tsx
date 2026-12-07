import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Textarea } from './textarea'

describe('Textarea', () => {
  it('renders with data-slot="textarea" and forwards native attributes', () => {
    render(
      <Textarea
        id="notes"
        aria-label="Observação"
        placeholder="Detalhes adicionais"
        maxLength={500}
      />,
    )

    const textarea = screen.getByLabelText(/observação/i)
    expect(textarea).toHaveAttribute('data-slot', 'textarea')
    expect(textarea).toHaveAttribute('placeholder', 'Detalhes adicionais')
    expect(textarea).toHaveAttribute('maxlength', '500')
    expect(textarea).not.toHaveAttribute('aria-invalid')
  })

  it('sets error state and aria-invalid when error is true', () => {
    render(<Textarea aria-label="Motivo" error />)

    const textarea = screen.getByLabelText(/motivo/i)
    expect(textarea).toHaveAttribute('data-state', 'error')
    expect(textarea).toHaveAttribute('aria-invalid', 'true')
  })

  it('sets disabled state when disabled', () => {
    render(<Textarea aria-label="Motivo" disabled />)

    const textarea = screen.getByLabelText(/motivo/i)
    expect(textarea).toHaveAttribute('data-state', 'disabled')
    expect(textarea).toBeDisabled()
  })
})
