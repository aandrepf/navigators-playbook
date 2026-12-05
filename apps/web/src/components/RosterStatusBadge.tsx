import type { ReactNode } from 'react'
import type { UnavailabilityType } from '../api/client'
import { PendingClockLabel, UnavailabilityMarkLabel } from './NavIcons'
import { Badge, type BadgeProps } from './ui'

export type RosterStatus =
  | 'disponivel'
  | 'indisponivel'
  | 'lesionado'
  | 'reformado'

const STATUS_CONFIG: Record<
  RosterStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  disponivel: { label: 'Disponível', variant: 'available' },
  indisponivel: { label: 'Indisponível', variant: 'unavailable' },
  lesionado: { label: 'Lesionado', variant: 'injured' },
  reformado: { label: 'Reformado', variant: 'retired' },
}

function getUnavailabilityLabel(unavailabilityType?: UnavailabilityType | null): ReactNode {
  if (unavailabilityType === 'justificada' || unavailabilityType === 'injustificada') {
    return (
      <UnavailabilityMarkLabel kind={unavailabilityType}>
        Indisponível
      </UnavailabilityMarkLabel>
    )
  }
  return (
    <PendingClockLabel tone="status" label="Aguardando análise">
      Indisponível
    </PendingClockLabel>
  )
}

export function RosterStatusBadge({
  status,
  returnDate,
  unavailabilityType,
}: {
  status: RosterStatus
  returnDate?: string
  unavailabilityType?: UnavailabilityType | null
}) {
  const config = STATUS_CONFIG[status]
  const label =
    status === 'indisponivel' ? getUnavailabilityLabel(unavailabilityType) : config.label
  const subvariant =
    status === 'indisponivel' ? (unavailabilityType ?? 'pendente') : undefined

  return (
    <Badge
      variant={config.variant}
      data-subvariant={subvariant}
      className={
        subvariant
          ? `roster-status-badge roster-status-badge--${subvariant}`
          : 'roster-status-badge'
      }
    >
      {label}
      {status === 'lesionado' && returnDate && <span>(retorno {returnDate})</span>}
    </Badge>
  )
}
