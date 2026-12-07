import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { cn } from '../../../lib/utils'

export interface SelectOption {
  value: string
  label: ReactNode
  triggerLabel?: ReactNode
  disabled?: boolean
}

export interface SelectChangeEvent {
  target: { value: string; name?: string }
  currentTarget: { value: string; name?: string }
}

export interface SelectProps {
  id?: string
  name?: string
  value?: string
  defaultValue?: string
  /** Marks the field as invalid and applies error styles. */
  error?: boolean
  /** Disables the dropdown. */
  disabled?: boolean
  /** Placeholder text shown when no option matches the current value. */
  placeholder?: string
  /** Optional inline prefix rendered inside the trigger before the selected value (e.g. "Unidade:"). */
  prefix?: string
  /** Optional compact prefix shown on narrow viewports (< 1024px) instead of `prefix`. */
  mobilePrefix?: string
  /** Popover horizontal alignment relative to the trigger. */
  menuAlign?: 'start' | 'end'
  options?: SelectOption[]
  children?: ReactNode
  className?: string
  onChange?: (event: SelectChangeEvent) => void
  onValueChange?: (value: string) => void
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

function extractOptionsFromChildren(children: ReactNode): SelectOption[] {
  const extracted: SelectOption[] = []

  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)) {
      return
    }
    if (child.type !== 'option') {
      return
    }
    const labelText =
      typeof child.props.children === 'string' || typeof child.props.children === 'number'
        ? String(child.props.children)
        : ''
    const rawValue = child.props.value !== undefined ? String(child.props.value) : labelText
    extracted.push({
      value: rawValue,
      label: labelText || rawValue,
      disabled: Boolean(child.props.disabled),
    })
  })

  return extracted
}

function findNextEnabledIndex(
  options: readonly SelectOption[],
  startIndex: number,
  direction: 1 | -1,
): number {
  if (options.length === 0) {
    return -1
  }
  for (let step = 1; step <= options.length; step++) {
    const idx = (startIndex + direction * step + options.length) % options.length
    if (!options[idx]?.disabled) {
      return idx
    }
  }
  return -1
}

function findFirstEnabledIndex(options: readonly SelectOption[]): number {
  return options.findIndex((option) => !option.disabled)
}

function findLastEnabledIndex(options: readonly SelectOption[]): number {
  for (let i = options.length - 1; i >= 0; i--) {
    if (!options[i]?.disabled) {
      return i
    }
  }
  return -1
}

export function Select({
  id,
  name,
  value,
  defaultValue,
  error,
  disabled,
  placeholder,
  prefix,
  mobilePrefix,
  menuAlign = 'start',
  options,
  children,
  className,
  onChange,
  onValueChange,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: SelectProps) {
  const generatedId = useId()
  const listboxId = `${id ?? generatedId}-listbox`
  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const resolvedOptions = useMemo<SelectOption[]>(() => {
    if (options) {
      return options
    }
    return extractOptionsFromChildren(children)
  }, [options, children])

  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (defaultValue !== undefined) {
      return defaultValue
    }
    if (placeholder) {
      return ''
    }
    const firstEnabled = resolvedOptions.find((option) => !option.disabled)
    return firstEnabled?.value ?? ''
  })

  const currentValue = isControlled ? value : internalValue
  const [open, setOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  const isOpen = open && !disabled

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [isOpen])

  const selectedIndex = resolvedOptions.findIndex((option) => option.value === currentValue)
  const selectedOption = selectedIndex >= 0 ? resolvedOptions[selectedIndex] : undefined
  const displayLabel = selectedOption
    ? (selectedOption.triggerLabel ?? selectedOption.label)
    : (placeholder ?? '')
  const isPlaceholder = !selectedOption && Boolean(placeholder)

  function getInitialHighlightIndex(): number {
    if (selectedIndex >= 0 && !resolvedOptions[selectedIndex]?.disabled) {
      return selectedIndex
    }
    return findFirstEnabledIndex(resolvedOptions)
  }

  function openMenu(initialIndex?: number) {
    if (disabled) {
      return
    }
    setOpen(true)
    setHighlightedIndex(initialIndex !== undefined ? initialIndex : getInitialHighlightIndex())
  }

  function closeMenu(restoreFocus = false) {
    setOpen(false)
    if (restoreFocus) {
      triggerRef.current?.focus()
    }
  }

  function handleToggle() {
    if (disabled) {
      return
    }
    if (isOpen) {
      closeMenu()
    } else {
      openMenu()
    }
  }

  function handleSelectOption(option: SelectOption) {
    if (disabled || option.disabled) {
      return
    }
    if (!isControlled) {
      setInternalValue(option.value)
    }
    onValueChange?.(option.value)
    if (onChange) {
      const target = { value: option.value, name }
      onChange({ target, currentTarget: target })
    }
    closeMenu(true)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) {
      return
    }

    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault()
        if (!isOpen) {
          openMenu(getInitialHighlightIndex())
        } else {
          const base = highlightedIndex >= 0 ? highlightedIndex : -1
          const next = findNextEnabledIndex(resolvedOptions, base, 1)
          if (next >= 0) {
            setHighlightedIndex(next)
          }
        }
        break
      }
      case 'ArrowUp': {
        event.preventDefault()
        if (!isOpen) {
          const idx =
            selectedIndex >= 0 && !resolvedOptions[selectedIndex]?.disabled
              ? selectedIndex
              : findLastEnabledIndex(resolvedOptions)
          openMenu(idx)
        } else {
          const base = highlightedIndex >= 0 ? highlightedIndex : 0
          const prev = findNextEnabledIndex(resolvedOptions, base, -1)
          if (prev >= 0) {
            setHighlightedIndex(prev)
          }
        }
        break
      }
      case 'Home': {
        if (isOpen) {
          event.preventDefault()
          const first = findFirstEnabledIndex(resolvedOptions)
          if (first >= 0) {
            setHighlightedIndex(first)
          }
        }
        break
      }
      case 'End': {
        if (isOpen) {
          event.preventDefault()
          const last = findLastEnabledIndex(resolvedOptions)
          if (last >= 0) {
            setHighlightedIndex(last)
          }
        }
        break
      }
      case 'Enter':
      case ' ': {
        event.preventDefault()
        if (!isOpen) {
          openMenu()
        } else {
          const candidate =
            highlightedIndex >= 0 ? resolvedOptions[highlightedIndex] : undefined
          if (candidate && !candidate.disabled) {
            handleSelectOption(candidate)
          } else {
            closeMenu(true)
          }
        }
        break
      }
      case 'Escape': {
        if (isOpen) {
          event.preventDefault()
          closeMenu(true)
        }
        break
      }
      case 'Tab': {
        if (isOpen) {
          setOpen(false)
        }
        break
      }
      default:
        break
    }
  }

  const activeOptionId =
    isOpen && highlightedIndex >= 0 && resolvedOptions[highlightedIndex]
      ? `${listboxId}-option-${highlightedIndex}`
      : undefined

  const triggerState = disabled ? 'disabled' : error ? 'error' : isOpen ? 'open' : undefined

  return (
    <div
      ref={rootRef}
      className="ui-dropdown"
      data-slot="select-root"
      data-open={isOpen ? 'true' : 'false'}
    >
      {name && <input type="hidden" name={name} value={currentValue} />}

      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        data-slot="select"
        data-state={triggerState}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-invalid={error || undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        className={cn(
          'ui-dropdown__trigger',
          prefix && 'ui-dropdown__trigger--with-prefix',
          className,
        )}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
      >
        <span className="ui-dropdown__value-group">
          {prefix && (
            <span className="ui-dropdown__prefix" aria-hidden="true">
              {mobilePrefix ? (
                <>
                  <span className="ui-dropdown__prefix--desktop">{prefix}</span>
                  <span className="ui-dropdown__prefix--mobile">{mobilePrefix}</span>
                </>
              ) : (
                prefix
              )}
            </span>
          )}
          <span
            className={cn(
              'ui-dropdown__value',
              isPlaceholder && 'ui-dropdown__value--placeholder',
            )}
          >
            {displayLabel}
          </span>
        </span>
        <svg
          width={14}
          height={14}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="ui-dropdown__chevron"
        >
          <path d="M6 8l4 4 4-4" />
        </svg>
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className={cn(
            'ui-dropdown__menu',
            menuAlign === 'end' && 'ui-dropdown__menu--end',
          )}
          data-slot="select-menu"
        >
          {resolvedOptions.map((option, index) => {
            const isSelected = option.value === currentValue
            const isHighlighted = index === highlightedIndex && !option.disabled
            return (
              <div
                key={`${option.value}-${index}`}
                id={`${listboxId}-option-${index}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={option.disabled || undefined}
                data-value={option.value}
                data-highlighted={isHighlighted ? 'true' : undefined}
                className="ui-dropdown__option"
                onMouseEnter={() => {
                  if (!option.disabled) {
                    setHighlightedIndex(index)
                  }
                }}
                onMouseDown={(event) => {
                  event.preventDefault()
                }}
                onClick={() => handleSelectOption(option)}
              >
                {option.label}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
