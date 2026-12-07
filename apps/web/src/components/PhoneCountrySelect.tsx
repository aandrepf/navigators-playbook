import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  filterPhoneCountries,
  getPhoneCountry,
  type PhoneCountry,
  type PhoneCountryCode,
} from '../domain/phoneCountries'
import { cn } from '../lib/utils'
import { CountryFlagIcon, SearchIcon } from './NavIcons'
import { Tooltip } from './ui'

export interface PhoneCountrySelectProps {
  id?: string
  value: PhoneCountryCode
  onChange: (code: PhoneCountryCode) => void
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

export function PhoneCountrySelect({
  id,
  value,
  onChange,
  disabled,
  className,
  'aria-label': ariaLabel = 'Prefixo do país',
}: PhoneCountrySelectProps) {
  const generatedId = useId()
  const baseId = id ?? generatedId
  const listboxId = `${baseId}-listbox`

  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const optionRefs = useRef<Array<HTMLDivElement | null>>([])

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const isOpen = open && !disabled
  const selectedCountry = getPhoneCountry(value)
  const filteredCountries = useMemo(() => filterPhoneCountries(query), [query])

  const effectiveHighlightedIndex =
    filteredCountries.length > 0
      ? Math.min(Math.max(highlightedIndex, 0), filteredCountries.length - 1)
      : -1

  useEffect(() => {
    if (!isOpen) {
      return
    }
    searchInputRef.current?.focus()
  }, [isOpen])

  useEffect(() => {
    if (!isOpen || effectiveHighlightedIndex < 0) {
      return
    }
    const targetOption = optionRefs.current[effectiveHighlightedIndex]
    if (targetOption && typeof targetOption.scrollIntoView === 'function') {
      targetOption.scrollIntoView({ block: 'nearest' })
    }
  }, [isOpen, effectiveHighlightedIndex])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setOpen(false)
        setQuery('')
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [isOpen])

  function openMenu() {
    if (disabled) {
      return
    }
    setQuery('')
    const selectedIdx = filterPhoneCountries('').findIndex((country) => country.code === value)
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0)
    setOpen(true)
  }

  function closeMenu(restoreFocus = false) {
    setOpen(false)
    setQuery('')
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

  function handleSelectCountry(country: PhoneCountry) {
    if (disabled) {
      return
    }
    onChange(country.code)
    closeMenu(true)
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery)
    setHighlightedIndex(0)
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) {
      return
    }
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Enter':
      case ' ': {
        event.preventDefault()
        if (!isOpen) {
          openMenu()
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
          closeMenu(false)
        }
        break
      }
      default:
        break
    }
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault()
        if (filteredCountries.length > 0) {
          setHighlightedIndex((prev) => (prev + 1) % filteredCountries.length)
        }
        break
      }
      case 'ArrowUp': {
        event.preventDefault()
        if (filteredCountries.length > 0) {
          setHighlightedIndex(
            (prev) => (prev - 1 + filteredCountries.length) % filteredCountries.length,
          )
        }
        break
      }
      case 'Enter': {
        event.preventDefault()
        const candidate =
          effectiveHighlightedIndex >= 0
            ? filteredCountries[effectiveHighlightedIndex]
            : undefined
        if (candidate) {
          handleSelectCountry(candidate)
        }
        break
      }
      case 'Escape': {
        event.preventDefault()
        closeMenu(true)
        break
      }
      case 'Tab': {
        closeMenu(false)
        break
      }
      default:
        break
    }
  }

  const activeOptionId =
    isOpen && effectiveHighlightedIndex >= 0
      ? `${listboxId}-option-${effectiveHighlightedIndex}`
      : undefined

  return (
    <div
      ref={rootRef}
      className="ui-dropdown phone-country-select"
      data-slot="select-root"
      data-open={isOpen ? 'true' : 'false'}
    >
      <Tooltip
        content={`${selectedCountry.name} (${selectedCountry.dialCode})`}
        placement="top"
        disabled={isOpen || disabled}
      >
        <button
          ref={triggerRef}
          type="button"
          id={baseId}
          role="combobox"
          data-slot="select"
          data-state={disabled ? 'disabled' : isOpen ? 'open' : undefined}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-label={ariaLabel}
          disabled={disabled}
          className={cn('ui-dropdown__trigger', className)}
          onClick={handleToggle}
          onKeyDown={handleTriggerKeyDown}
        >
          <span className="ui-dropdown__value-group">
            <span className="ui-dropdown__value">
              <span className="profile-phone-option profile-phone-option--trigger">
                <CountryFlagIcon code={selectedCountry.code} />
                <span>{selectedCountry.dialCode}</span>
              </span>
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
      </Tooltip>

      {isOpen && (
        <div className="ui-dropdown__menu phone-country-select__menu" data-slot="select-menu">
          <div className="phone-country-select__search-wrap">
            <SearchIcon size={15} className="phone-country-select__search-icon" />
            <input
              ref={searchInputRef}
              type="search"
              aria-label="Buscar país ou prefixo"
              placeholder="Buscar país ou código..."
              className="phone-country-select__search"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="phone-country-select__list"
          >
            {filteredCountries.length === 0 ? (
              <p className="phone-country-select__empty">Nenhum país encontrado</p>
            ) : (
              filteredCountries.map((country, index) => {
                const isSelected = country.code === value
                const isHighlighted = index === effectiveHighlightedIndex
                return (
                  <div
                    key={country.code}
                    ref={(el) => {
                      optionRefs.current[index] = el
                    }}
                    id={`${listboxId}-option-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    data-value={country.code}
                    data-highlighted={isHighlighted ? 'true' : undefined}
                    className="ui-dropdown__option phone-country-select__option"
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => handleSelectCountry(country)}
                  >
                    <span className="profile-phone-option">
                      <CountryFlagIcon code={country.code} />
                      <span className="profile-phone-option__name">{country.name}</span>{' '}
                      <span className="profile-phone-option__dial">({country.dialCode})</span>
                    </span>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
