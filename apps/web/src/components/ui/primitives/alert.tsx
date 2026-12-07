import type { ReactNode } from 'react'
import { cn } from '../../../lib/utils'

export type AlertVariant = 'info' | 'warning' | 'error' | 'success'
export type AlertRole = 'alert' | 'status' | 'note'

export interface AlertProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Visual and semantic emphasis aligned to InvoiceXpress Alert (Figma 1053:900). */
  variant?: AlertVariant
  /** Optional bold title rendered above the body content. */
  title?: ReactNode
  /** Alert message body. */
  children?: ReactNode
  /** Semantic ARIA role override; defaults to alert/status/note by variant. */
  role?: AlertRole
}

const DEFAULT_ROLE_BY_VARIANT: Record<AlertVariant, AlertRole> = {
  info: 'note',
  warning: 'alert',
  error: 'alert',
  success: 'status',
}

function AlertIcon({ variant }: { variant: AlertVariant }) {
  const shared = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    'data-slot': 'icon',
  }

  switch (variant) {
    case 'info':
      return (
        <svg {...shared} data-icon="info">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      )
    case 'warning':
      return (
        <svg {...shared} data-icon="triangle-alert">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
      )
    case 'error':
      return (
        <svg {...shared} data-icon="circle-x">
          <circle cx="12" cy="12" r="10" />
          <path d="m15 9-6 6" />
          <path d="m9 9 6 6" />
        </svg>
      )
    case 'success':
      return (
        <svg {...shared} data-icon="circle-check">
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      )
  }
}

/** InvoiceXpress-style operational alert banner with 4px semantic left border. */
export function Alert({
  variant = 'info',
  title,
  children,
  role,
  className,
  ...props
}: AlertProps) {
  const resolvedRole = role ?? DEFAULT_ROLE_BY_VARIANT[variant]

  return (
    <div
      data-slot="alert"
      data-variant={variant}
      role={resolvedRole}
      className={cn('ui-alert', className)}
      {...props}
    >
      <span className="ui-alert__icon" data-slot="alert-icon" aria-hidden="true">
        <AlertIcon variant={variant} />
      </span>
      <div className="ui-alert__content" data-slot="alert-content">
        {title && (
          <p className="ui-alert__title" data-slot="alert-title">
            {title}
          </p>
        )}
        {children != null && (
          <div className="ui-alert__body" data-slot="alert-body">
            {children}
          </div>
        )}
      </div>
    </div>
  )
}
