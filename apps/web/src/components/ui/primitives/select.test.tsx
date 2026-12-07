import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Select } from './select'

describe('Select', () => {
  it('renders combobox with data-slot and placeholder when no option is selected', () => {
    render(
      <Select
        placeholder="Escolha"
        options={[
          { value: 'sim', label: 'Sim' },
          { value: 'nao', label: 'Não' },
        ]}
      />,
    )

    const trigger = screen.getByRole('combobox')
    expect(trigger).toHaveAttribute('data-slot', 'select')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveTextContent('Escolha')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens listbox on click, selects option by click and notifies onChange and onValueChange', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()
    const handleValueChange = vi.fn()

    render(
      <Select
        id="filtro-unidade"
        name="unidade"
        placeholder="Escolha"
        onChange={handleChange}
        onValueChange={handleValueChange}
        options={[
          { value: 'a', label: 'Opção A' },
          { value: 'b', label: 'Opção B' },
        ]}
      />,
    )

    const trigger = screen.getByRole('combobox')
    await user.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await user.click(screen.getByRole('option', { name: 'Opção B' }))

    expect(handleValueChange).toHaveBeenCalledWith('b')
    expect(handleChange).toHaveBeenCalledTimes(1)
    expect(handleChange.mock.calls[0]?.[0]?.target.value).toBe('b')
    expect(trigger).toHaveTextContent('Opção B')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(document.querySelector('input[type="hidden"][name="unidade"]')).toHaveValue('b')
  })

  it('supports keyboard navigation with ArrowDown, ArrowUp, Enter and Escape', async () => {
    const user = userEvent.setup()
    const handleValueChange = vi.fn()

    render(
      <Select
        defaultValue="a"
        onValueChange={handleValueChange}
        options={[
          { value: 'a', label: 'Primeira' },
          { value: 'b', label: 'Desabilitada', disabled: true },
          { value: 'c', label: 'Terceira' },
          { value: 'd', label: 'Quarta' },
        ]}
      />,
    )

    const trigger = screen.getByRole('combobox')
    trigger.focus()

    // Abre com ArrowDown e pula a opção desabilitada
    await user.keyboard('{ArrowDown}')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { name: 'Terceira' })).toHaveAttribute(
      'data-highlighted',
      'true',
    )

    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { name: 'Quarta' })).toHaveAttribute(
      'data-highlighted',
      'true',
    )

    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('option', { name: 'Terceira' })).toHaveAttribute(
      'data-highlighted',
      'true',
    )

    await user.keyboard('{Enter}')
    expect(handleValueChange).toHaveBeenCalledWith('c')
    expect(trigger).toHaveTextContent('Terceira')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    // Reabre com Space e fecha com Escape sem alterar valor
    await user.keyboard(' ')
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes menu when clicking outside the dropdown', async () => {
    const user = userEvent.setup()
    render(
      <div>
        <Select
          options={[
            { value: 'a', label: 'Opção A' },
            { value: 'b', label: 'Opção B' },
          ]}
        />
        <button type="button">Fora</button>
      </div>,
    )

    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Fora' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('handles disabled and error states and supports option children', async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <Select disabled error>
        <option value="x">Item X</option>
        <option value="y">Item Y</option>
      </Select>,
    )

    const trigger = screen.getByRole('combobox')
    expect(trigger).toBeDisabled()
    expect(trigger).toHaveAttribute('data-state', 'disabled')
    expect(trigger).toHaveAttribute('aria-invalid', 'true')
    expect(trigger).toHaveTextContent('Item X')

    await user.click(trigger)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    rerender(
      <Select error>
        <option value="x">Item X</option>
        <option value="y">Item Y</option>
      </Select>,
    )

    expect(screen.getByRole('combobox')).toHaveAttribute('data-state', 'error')
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true')
  })

  it('displays triggerLabel in the trigger when provided while keeping full label in listbox options', async () => {
    const user = userEvent.setup()
    render(
      <Select
        value="PT"
        aria-label="Prefixo"
        options={[
          { value: 'PT', label: 'Portugal (+351)', triggerLabel: '+351' },
          { value: 'BR', label: 'Brasil (+55)', triggerLabel: '+55' },
        ]}
      />,
    )

    const trigger = screen.getByRole('combobox', { name: 'Prefixo' })
    expect(trigger).toHaveTextContent('+351')
    expect(trigger).not.toHaveTextContent('Portugal')

    await user.click(trigger)
    expect(screen.getByRole('option', { name: 'Portugal (+351)' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Brasil (+55)' })).toBeInTheDocument()
  })
})
