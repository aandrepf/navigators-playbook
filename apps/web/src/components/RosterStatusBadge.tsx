import type { ReactNode } from 'react'
import type { UnavailabilityType } from '../api/client'
import { DescribedBadge } from './DescribedBadge'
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

function unavailabilityDescription(unavailabilityType?: UnavailabilityType | null): string {
  if (unavailabilityType === 'justificada') {
    return 'Indisponível (Justificada)'
  }
  if (unavailabilityType === 'injustificada') {
    return 'Indisponível (Injustificada)'
  }
  return 'Indisponível (Aguardando análise)'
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
  const subvariant =
    status === 'indisponivel' ? (unavailabilityType ?? 'pendente') : undefined
  const className = subvariant
    ? `roster-status-badge roster-status-badge--${subvariant}`
    : 'roster-status-badge'

  if (status === 'indisponivel') {
    return (
      <DescribedBadge
        description={unavailabilityDescription(unavailabilityType)}
        variant={config.variant}
        data-subvariant={subvariant}
        className={className}
      >
        {getUnavailabilityLabel(unavailabilityType)}
      </DescribedBadge>
    )
  }

  return (
    <Badge variant={config.variant} className={className}>
      {config.label}
      {status === 'lesionado' && returnDate && <span>(retorno {returnDate})</span>}
    </Badge>
  )
}
