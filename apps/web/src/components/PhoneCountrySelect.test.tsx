import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PhoneCountrySelect } from './PhoneCountrySelect'
import type { PhoneCountryCode } from '../domain/phoneCountries'

function ControlledPhoneCountrySelect({
  initial = 'PT',
  onChangeSpy,
}: {
  initial?: PhoneCountryCode
  onChangeSpy?: (code: PhoneCountryCode) => void
}) {
  const [value, setValue] = useState<PhoneCountryCode>(initial)
  return (
    <div>
      <PhoneCountrySelect
        id="phone-country-test"
        value={value}
        onChange={(code) => {
          setValue(code)
          onChangeSpy?.(code)
        }}
      />
      <button type="button">Fora</button>
    </div>
  )
}

describe('PhoneCountrySelect', () => {
  it('mounts only 1 flag icon when closed and does not render listbox before interaction', () => {
    const { container } = render(<ControlledPhoneCountrySelect />)

    const trigger = screen.getByRole('combobox', { name: /prefixo do país/i })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveTextContent('+351')
    expect(trigger.querySelector('[data-flag="pt"]')).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="flag-icon"]')).toHaveLength(1)
  })

  it('opens popover, filters diacritic-insensitively and by dial code, and selects Japan (+81)', async () => {
    const user = userEvent.setup()
    const onChangeSpy = vi.fn()
    render(<ControlledPhoneCountrySelect onChangeSpy={onChangeSpy} />)

    const trigger = screen.getByRole('combobox', { name: /prefixo do país/i })
    await user.click(trigger)

    const searchInput = screen.getByRole('searchbox', { name: /buscar país ou prefixo/i })
    expect(searchInput).toHaveFocus()
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    // Busca sem acento ("japao")
    await user.type(searchInput, 'japao')
    const japanOption = screen.getByRole('option', { name: /japão \(\+81\)/i })
    expect(japanOption).toBeInTheDocument()

    // Busca por prefixo (+81 e 81)
    await user.clear(searchInput)
    await user.type(searchInput, '+81')
    expect(screen.getByRole('option', { name: /japão \(\+81\)/i })).toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, '81')
    expect(screen.getByRole('option', { name: /japão \(\+81\)/i })).toBeInTheDocument()

    await user.click(screen.getByRole('option', { name: /japão \(\+81\)/i }))

    expect(onChangeSpy).toHaveBeenCalledWith('JP')
    expect(trigger).toHaveTextContent('+81')
    expect(trigger.querySelector('[data-flag="jp"]')).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('supports keyboard navigation (ArrowDown, ArrowUp, Enter, Escape) and shows empty message', async () => {
    const user = userEvent.setup()
    const onChangeSpy = vi.fn()
    render(<ControlledPhoneCountrySelect onChangeSpy={onChangeSpy} />)

    const trigger = screen.getByRole('combobox', { name: /prefixo do país/i })
    await user.click(trigger)

    const searchInput = screen.getByRole('searchbox', { name: /buscar país ou prefixo/i })
    await user.type(searchInput, 'zzzz-inexistente')
    expect(screen.getByText('Nenhum país encontrado')).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, '+1')
    await user.keyboard('{ArrowDown}{ArrowUp}{Enter}')

    expect(onChangeSpy).toHaveBeenCalledTimes(1)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    // Reabre e fecha com Escape restaurando o foco no trigger
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes popover without changing value when clicking outside', async () => {
    const user = userEvent.setup()
    const onChangeSpy = vi.fn()
    render(<ControlledPhoneCountrySelect onChangeSpy={onChangeSpy} />)

    await user.click(screen.getByRole('combobox', { name: /prefixo do país/i }))
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Fora' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onChangeSpy).not.toHaveBeenCalled()
  })
})
