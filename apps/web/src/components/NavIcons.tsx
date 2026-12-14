import { useId, type ComponentType } from 'react'
import { hasFlag } from 'country-flag-icons'
import * as CountryFlags from 'country-flag-icons/react/3x2'
import type { PhoneCountryCode } from '../domain/phoneCountries'

export type NavIconName = 'home' | 'evento' | 'playbook' | 'jogo' | 'staff' | 'elenco' | 'perfil'

interface IconProps {
  size?: number
  strokeWidth?: number
  className?: string
}

export function NavigatorsMark({
  size = 'default',
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  size?: 'default' | 'sm'
}) {
  return (
    <span
      {...props}
      className={[
        size === 'sm' ? 'navigators-mark navigators-mark--sm' : 'navigators-mark',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      data-slot="brand-mark"
      aria-hidden="true"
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
    case 'staff':
      return (
        <svg {...shared}>
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
          <path d="m9 12 2 2 4-4" />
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

export function CrownIcon({ size = 14, strokeWidth = 1.6, className = 'nav-icon' }: IconProps) {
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
      data-icon="crown"
      className={className}
    >
      <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
      <path d="M5 21h14" />
    </svg>
  )
}

export function ArrowUpRightIcon({
  size = 14,
  strokeWidth = 1.6,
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
      data-icon="arrow-up-right"
      className={className}
    >
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </svg>
  )
}

export function ShieldIcon({ size = 14, strokeWidth = 1.6, className = 'nav-icon' }: IconProps) {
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
      data-icon="shield"
      className={className}
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  )
}

export function ShieldCheckIcon({
  size = 14,
  strokeWidth = 1.6,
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
      data-icon="shield-check"
      className={className}
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

export function ZapIcon({ size = 14, strokeWidth = 1.6, className = 'nav-icon' }: IconProps) {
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
      data-icon="zap"
      className={className}
    >
      <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
    </svg>
  )
}

export function ClockDecorativeIcon({
  size = 13,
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
      data-icon="clock"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

type VectorFlagComponent = ComponentType<{ className?: string }>

const COUNTRY_FLAG_COMPONENTS: Partial<Record<string, VectorFlagComponent>> = CountryFlags

export function CountryFlagIcon({ code }: { code: PhoneCountryCode }) {
  const FlagSvg = hasFlag(code) ? COUNTRY_FLAG_COMPONENTS[code] : undefined

  return (
    <span
      data-slot="flag-icon"
      data-flag={code.toLowerCase()}
      className="phone-flag-icon"
      aria-hidden="true"
    >
      {FlagSvg ? (
        <FlagSvg className="phone-flag-icon__svg" />
      ) : (
        <svg viewBox="0 0 18 13" className="phone-flag-icon__svg">
          <rect width="18" height="13" fill="#CBD5E1" />
          <path d="M0 6.5H18M9 0V13" stroke="#64748B" strokeWidth="1.2" />
        </svg>
      )}
    </span>
  )
}

function renderLanguageFlagArtwork(code: 'pt' | 'en' | 'es') {
  switch (code) {
    case 'pt':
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
    case 'en':
      return (
        <>
          <rect width="18" height="13" fill="#012169" />
          <path d="M0 0L18 13M18 0L0 13" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M0 0L18 13M18 0L0 13" stroke="#C8102E" strokeWidth="1.1" />
          <path d="M9 0V13M0 6.5H18" stroke="#FFFFFF" strokeWidth="3.6" />
          <path d="M9 0V13M0 6.5H18" stroke="#C8102E" strokeWidth="2" />
        </>
      )
    case 'es':
      return (
        <>
          <rect width="18" height="13" fill="#AA151B" />
          <rect y="3.25" width="18" height="6.5" fill="#F1BF00" />
          <rect x="4" y="4.7" width="2" height="3.6" rx="0.5" fill="#AA151B" />
        </>
      )
  }
}

export function LanguageFlagIcon({ code }: { code: 'pt' | 'en' | 'es' }) {
  const clipId = useId()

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
      <g clipPath={`url(#${clipId})`}>{renderLanguageFlagArtwork(code)}</g>
    </svg>
  )
}
