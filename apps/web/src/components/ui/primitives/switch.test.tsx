import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Switch } from './switch'

describe('Switch', () => {
  it('renders accessible switch attributes and toggles via click and keyboard', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()

    const { rerender } = render(
      <Switch
        checked={false}
        onCheckedChange={onCheckedChange}
        aria-label="Coordenador de Special Teams"
      />,
    )

    const toggle = screen.getByRole('switch', { name: 'Coordenador de Special Teams' })
    expect(toggle).toHaveAttribute('type', 'button')
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(toggle).toHaveAttribute('data-slot', 'switch')
    expect(toggle).toHaveAttribute('data-state', 'unchecked')
    expect(toggle.querySelector('[data-icon="check"]')).toBeNull()

    await user.click(toggle)
    expect(onCheckedChange).toHaveBeenCalledWith(true)

    rerender(
      <Switch
        checked={true}
        onCheckedChange={onCheckedChange}
        aria-label="Coordenador de Special Teams"
      />,
    )

    expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(toggle).toHaveAttribute('data-state', 'checked')
    expect(toggle.querySelector('[data-icon="check"]')).toBeInTheDocument()

    toggle.focus()
    await user.keyboard(' ')
    expect(onCheckedChange).toHaveBeenCalledWith(false)
  })

  it('does not toggle when disabled', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()

    render(
      <Switch
        checked={false}
        disabled
        onCheckedChange={onCheckedChange}
        aria-label="Coordenador de Special Teams"
      />,
    )

    const toggle = screen.getByRole('switch', { name: 'Coordenador de Special Teams' })
    expect(toggle).toBeDisabled()

    await user.click(toggle)
    expect(onCheckedChange).not.toHaveBeenCalled()
  })
})
