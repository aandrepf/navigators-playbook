import { useId } from 'react'
import type { PhoneCountryCode } from '../domain/phoneCountries'

export type NavIconName = 'home' | 'evento' | 'playbook' | 'jogo' | 'elenco' | 'perfil'

interface IconProps {
  size?: number
  strokeWidth?: number
  className?: string
}

export function NavigatorsMark({
  size = 'default',
  style,
}: {
  size?: 'default' | 'sm'
  style?: React.CSSProperties
}) {
  return (
    <span
      className={size === 'sm' ? 'navigators-mark navigators-mark--sm' : 'navigators-mark'}
      data-slot="brand-mark"
      aria-hidden="true"
      style={style}
    >
      N
    </span>
  )
}

export function NavIcon({
  name,
  size = 20,
  strokeWidth = 1.5,
  className = 'nav-icon',
}: IconProps & { name: NavIconName }) {
  const shared = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    'data-slot': 'icon',
    'data-icon': name,
    className,
  }

  switch (name) {
    case 'home':
      return (
        <svg {...shared}>
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      )
    case 'evento':
      return (
        <svg {...shared}>
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      )
    case 'playbook':
      return (
        <svg {...shared}>
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      )
    case 'jogo':
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="10" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      )
    case 'elenco':
      return (
        <svg {...shared}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case 'perfil':
      return (
        <svg {...shared}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      )
  }
}

export function ThemeModeIcon({
  mode,
  size = 16,
  strokeWidth = 1.75,
}: {
  mode: 'light' | 'system' | 'dark'
  size?: number
  strokeWidth?: number
}) {
  const shared = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    'data-slot': 'icon',
    className: 'nav-icon',
  }

  if (mode === 'light') {
    return (
      <svg {...shared}>
        <circle cx="12" cy="12" r="4" />
        <line x1="12" y1="2" x2="12" y2="4" />
        <line x1="12" y1="20" x2="12" y2="22" />
        <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
        <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
        <line x1="2" y1="12" x2="4" y2="12" />
        <line x1="20" y1="12" x2="22" y2="12" />
        <line x1="6.34" y1="17.66" x2="4.93" y2="19.07" />
        <line x1="19.07" y1="4.93" x2="17.66" y2="6.34" />
      </svg>
    )
  }

  if (mode === 'dark') {
    return (
      <svg {...shared}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    )
  }

  return (
    <svg {...shared}>
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  )
}

export function MenuIcon({ size = 20, strokeWidth = 1.75, className = 'nav-icon' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      className={className}
    >
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
    </svg>
  )
}

export function CloseIcon({ size = 20, strokeWidth = 1.75, className = 'nav-icon' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      className={className}
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

export function SearchIcon({ size = 18, strokeWidth = 1.75, className = 'nav-icon' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      className={className}
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

export function ChevronRightIcon({
  size = 18,
  strokeWidth = 1.75,
  className = 'nav-icon',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      className={className}
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

export function CheckIcon({ size = 15, strokeWidth = 2.25, className = 'nav-icon' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      className={className}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

export function InfoIcon({ size = 18, strokeWidth = 1.75, className = 'nav-icon' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
}

export function ClockIcon({
  size = 16,
  strokeWidth = 1.5,
  label,
  tone,
}: IconProps & { label: string; tone: 'status' | 'position' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
      data-slot="icon"
      data-icon="clock"
      className={
        tone === 'position'
          ? 'pending-clock pending-clock--position'
          : 'pending-clock pending-clock--status'
      }
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

export function PendingClockLabel({
  children,
  tone,
  label,
}: {
  children: React.ReactNode
  tone: 'status' | 'position'
  label: string
}) {
  return (
    <span className="pending-label">
      <span className="pending-label__text">{children}</span>
      <ClockIcon tone={tone} label={label} />
    </span>
  )
}

export function CircleCheckIcon({
  size = 16,
  strokeWidth = 1.5,
  label,
}: IconProps & { label: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
      data-slot="icon"
      data-icon="circle-check"
      className="status-mark status-mark--justificada"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

export function CircleXIcon({
  size = 16,
  strokeWidth = 1.5,
  label,
}: IconProps & { label: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
      data-slot="icon"
      data-icon="circle-x"
      className="status-mark status-mark--injustificada"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  )
}

export function UnavailabilityMarkLabel({
  children,
  kind,
}: {
  children: React.ReactNode
  kind: 'justificada' | 'injustificada'
}) {
  const label = kind === 'justificada' ? 'Justificada' : 'Injustificada'
  return (
    <span className="pending-label">
      <span className="pending-label__text">{children}</span>
      {kind === 'justificada' ? (
        <CircleCheckIcon label={label} />
      ) : (
        <CircleXIcon label={label} />
      )}
    </span>
  )
}

export function AlertCircleIcon({
  size = 20,
  strokeWidth = 1.75,
  className = 'nav-icon',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  )
}

export function BookOpenIcon({
  size = 16,
  strokeWidth = 1.75,
  className = 'nav-icon',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      data-icon="book-open"
      className={className}
    >
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </svg>
  )
}

export function MessageCircleIcon({
  size = 16,
  strokeWidth = 1.75,
  className = 'nav-icon',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-slot="icon"
      data-icon="message-circle"
      className={className}
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  )
}

function renderFlagArtwork(code: PhoneCountryCode) {
  switch (code) {
    case 'PT':
      return (
        <>
          <rect width="18" height="13" fill="#DA291C" />
          <rect width="7.2" height="13" fill="#006600" />
          <circle cx="7.2" cy="6.5" r="2.6" fill="#FFCC00" />
          <rect
            x="6.1"
            y="5.1"
            width="2.2"
            height="2.8"
            rx="0.6"
            fill="#FFFFFF"
            stroke="#DA291C"
            strokeWidth="0.6"
          />
        </>
      )
    case 'BR':
      return (
        <>
          <rect width="18" height="13" fill="#009C3B" />
          <polygon points="9,1.8 15.8,6.5 9,11.2 2.2,6.5" fill="#FFDF00" />
          <circle cx="9" cy="6.5" r="2.5" fill="#002776" />
          <path d="M6.6 6.2c1.6-.6 3.3-.4 4.8.5" stroke="#FFFFFF" strokeWidth="0.7" fill="none" />
        </>
      )
    case 'ES':
      return (
        <>
          <rect width="18" height="13" fill="#AA151B" />
          <rect y="3.25" width="18" height="6.5" fill="#F1BF00" />
          <rect x="4" y="4.7" width="2" height="3.6" rx="0.5" fill="#AA151B" />
        </>
      )
    case 'US':
      return (
        <>
          <rect width="18" height="13" fill="#FFFFFF" />
          <rect y="0" width="18" height="1.86" fill="#B22234" />
          <rect y="3.72" width="18" height="1.86" fill="#B22234" />
          <rect y="7.44" width="18" height="1.86" fill="#B22234" />
          <rect y="11.14" width="18" height="1.86" fill="#B22234" />
          <rect width="8.2" height="7" fill="#3C3B6E" />
          <circle cx="2.2" cy="2" r="0.6" fill="#FFFFFF" />
          <circle cx="4.4" cy="2" r="0.6" fill="#FFFFFF" />
          <circle cx="6.6" cy="2" r="0.6" fill="#FFFFFF" />
          <circle cx="3.3" cy="3.7" r="0.6" fill="#FFFFFF" />
          <circle cx="5.5" cy="3.7" r="0.6" fill="#FFFFFF" />
          <circle cx="2.2" cy="5.4" r="0.6" fill="#FFFFFF" />
          <circle cx="4.4" cy="5.4" r="0.6" fill="#FFFFFF" />
          <circle cx="6.6" cy="5.4" r="0.6" fill="#FFFFFF" />
        </>
      )
    case 'GB':
      return (
        <>
          <rect width="18" height="13" fill="#012169" />
          <path d="M0 0L18 13M18 0L0 13" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M0 0L18 13M18 0L0 13" stroke="#C8102E" strokeWidth="1.1" />
          <path d="M9 0V13M0 6.5H18" stroke="#FFFFFF" strokeWidth="3.6" />
          <path d="M9 0V13M0 6.5H18" stroke="#C8102E" strokeWidth="2" />
        </>
      )
    case 'FR':
      return (
        <>
          <rect width="6" height="13" fill="#0055A4" />
          <rect x="6" width="6" height="13" fill="#FFFFFF" />
          <rect x="12" width="6" height="13" fill="#EF4135" />
        </>
      )
    case 'DE':
      return (
        <>
          <rect width="18" height="4.33" fill="#111827" />
          <rect y="4.33" width="18" height="4.34" fill="#DD0000" />
          <rect y="8.67" width="18" height="4.33" fill="#FFCE00" />
        </>
      )
    case 'IT':
      return (
        <>
          <rect width="6" height="13" fill="#009246" />
          <rect x="6" width="6" height="13" fill="#FFFFFF" />
          <rect x="12" width="6" height="13" fill="#CE2B37" />
        </>
      )
    case 'AO':
      return (
        <>
          <rect width="18" height="6.5" fill="#CC092F" />
          <rect y="6.5" width="18" height="6.5" fill="#111827" />
          <circle
            cx="9"
            cy="6.5"
            r="2.4"
            fill="none"
            stroke="#FFCB00"
            strokeWidth="1.1"
            strokeDasharray="3.2 1.2"
          />
          <circle cx="9" cy="6.5" r="0.8" fill="#FFCB00" />
        </>
      )
    case 'CV':
      return (
        <>
          <rect width="18" height="13" fill="#003893" />
          <rect y="6.2" width="18" height="3.1" fill="#FFFFFF" />
          <rect y="7.1" width="18" height="1.3" fill="#CF2027" />
          <circle
            cx="6.8"
            cy="7.75"
            r="2.1"
            fill="none"
            stroke="#F7D116"
            strokeWidth="0.9"
            strokeDasharray="0.9 0.9"
          />
        </>
      )
    case 'MZ':
      return (
        <>
          <rect width="18" height="4" fill="#007168" />
          <rect y="4" width="18" height="0.8" fill="#FFFFFF" />
          <rect y="4.8" width="18" height="3.4" fill="#111827" />
          <rect y="8.2" width="18" height="0.8" fill="#FFFFFF" />
          <rect y="9" width="18" height="4" fill="#FCE100" />
          <polygon points="0,0 7.6,6.5 0,13" fill="#D21034" />
          <circle cx="2.7" cy="6.5" r="1.4" fill="#FCE100" />
        </>
      )
    case 'CH':
      return (
        <>
          <rect width="18" height="13" fill="#D52B1E" />
          <rect x="7.5" y="2.6" width="3" height="7.8" fill="#FFFFFF" />
          <rect x="5.1" y="5" width="7.8" height="3" fill="#FFFFFF" />
        </>
      )
    case 'NL':
      return (
        <>
          <rect width="18" height="4.33" fill="#AE1C28" />
          <rect y="4.33" width="18" height="4.34" fill="#FFFFFF" />
          <rect y="8.67" width="18" height="4.33" fill="#21468B" />
        </>
      )
    case 'IE':
      return (
        <>
          <rect width="6" height="13" fill="#169B62" />
          <rect x="6" width="6" height="13" fill="#FFFFFF" />
          <rect x="12" width="6" height="13" fill="#FF883E" />
        </>
      )
  }
}

export function CountryFlagIcon({ code }: { code: PhoneCountryCode }) {
  const clipId = useId()

  return (
    <svg
      width={18}
      height={13}
      viewBox="0 0 18 13"
      aria-hidden="true"
      data-slot="flag-icon"
      data-flag={code.toLowerCase()}
      className="appearance-flag-icon"
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="18" height="13" rx="2" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {renderFlagArtwork(code)}
        <rect
          x="0.25"
          y="0.25"
          width="17.5"
          height="12.5"
          rx="1.75"
          fill="none"
          stroke="rgba(0, 0, 0, 0.12)"
          strokeWidth="0.5"
        />
      </g>
    </svg>
  )
}

export function LanguageFlagIcon({ code }: { code: 'pt' | 'en' | 'es' }) {
  const clipId = useId()
  const countryCode: PhoneCountryCode = code === 'en' ? 'GB' : code === 'es' ? 'ES' : 'PT'

  return (
    <svg
      width={18}
      height={13}
      viewBox="0 0 18 13"
      aria-hidden="true"
      data-slot="flag-icon"
      data-flag={code}
      className="appearance-flag-icon"
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="18" height="13" rx="2" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>{renderFlagArtwork(countryCode)}</g>
    </svg>
  )
}
