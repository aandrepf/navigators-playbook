import { cn } from '../../../lib/utils'

export interface SwitchProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'role' | 'type' | 'onChange'> {
  /** Controlled checked state. */
  checked: boolean
  /** Callback invoked with the next boolean state when toggled. */
  onCheckedChange?: (checked: boolean) => void
}

/** Accessible toggle switch matching Figma Control/Switch (1094:5585, 48x44px hit target). */
export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  className,
  onClick,
  ...props
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-slot="switch"
      data-state={checked ? 'checked' : 'unchecked'}
      disabled={disabled}
      className={cn('ui-switch', className)}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented && !disabled) {
          onCheckedChange?.(!checked)
        }
      }}
      {...props}
    >
      <span className="ui-switch__track" aria-hidden="true">
        {checked && (
          <svg
            width={12}
            height={12}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-slot="icon"
            data-icon="check"
            className="ui-switch__check"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
        <span className="ui-switch__thumb" />
      </span>
    </button>
  )
}
