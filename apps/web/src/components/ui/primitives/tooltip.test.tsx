import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Tooltip } from './tooltip'

describe('Tooltip', () => {
  it('opens on hover and focus, renders arrow in body portal, and closes on unhover, blur, and Escape', async () => {
    const user = userEvent.setup()
    render(
      <div>
        <Tooltip content="Tema claro" placement="top">
          <button type="button">Light</button>
        </Tooltip>
        <button type="button">Outro botão</button>
      </div>,
    )

    const trigger = screen.getByRole('button', { name: 'Light' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.hover(trigger)
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveAttribute('data-slot', 'tooltip')
    expect(tooltip).toHaveAttribute('data-placement', 'top')
    expect(tooltip).toHaveTextContent('Tema claro')
    expect(tooltip.parentElement).toBe(document.body)
    expect(tooltip.querySelector('[data-slot="tooltip-arrow"]')).toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id)

    await user.unhover(trigger)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(trigger).not.toHaveAttribute('aria-describedby')

    await user.tab()
    expect(trigger).toHaveFocus()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Tema claro')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.tab()
    expect(screen.getByRole('button', { name: 'Outro botão' })).toHaveFocus()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('does not render a tooltip when disabled or when content is empty', async () => {
    const user = userEvent.setup()
    render(
      <div>
        <Tooltip content="Indicação oculta" disabled>
          <button type="button">Desabilitado</button>
        </Tooltip>
        <Tooltip content="">
          <button type="button">Sem conteúdo</button>
        </Tooltip>
      </div>,
    )

    await user.hover(screen.getByRole('button', { name: 'Desabilitado' }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.hover(screen.getByRole('button', { name: 'Sem conteúdo' }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('shows tooltip via wrapper when wrapping a disabled button element', async () => {
    const user = userEvent.setup()
    render(
      <Tooltip
        content="Idioma: Português (Em breve)"
        wrapperClassName="appearance-segmented__tooltip-wrap"
      >
        <button type="button" disabled>
          PT
        </button>
      </Tooltip>,
    )

    const disabledBtn = screen.getByRole('button', { name: 'PT' })
    expect(disabledBtn).toBeDisabled()
    const wrapper = disabledBtn.closest('.ui-tooltip-trigger')
    expect(wrapper).toHaveClass('appearance-segmented__tooltip-wrap')

    await user.hover(wrapper!)
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Idioma: Português (Em breve)')
    expect(tooltip.querySelector('[data-slot="tooltip-arrow"]')).toBeInTheDocument()

    await user.unhover(wrapper!)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('preserves existing child handlers and aria-describedby', async () => {
    const user = userEvent.setup()
    const onMouseEnter = vi.fn()
    const onFocus = vi.fn()

    render(
      <div>
        <span id="extra-hint">Dica fixa</span>
        <Tooltip content="Descrição">
          <button
            type="button"
            aria-describedby="extra-hint"
            onMouseEnter={onMouseEnter}
            onFocus={onFocus}
          >
            Ação
          </button>
        </Tooltip>
      </div>,
    )

    const btn = screen.getByRole('button', { name: 'Ação' })
    await user.hover(btn)
    expect(onMouseEnter).toHaveBeenCalledTimes(1)
    const tooltip = screen.getByRole('tooltip')
    expect(btn).toHaveAttribute('aria-describedby', `extra-hint ${tooltip.id}`)

    await user.unhover(btn)
    await user.tab()
    expect(onFocus).toHaveBeenCalledTimes(1)
  })
})
