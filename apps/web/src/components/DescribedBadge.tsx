import { type ReactNode } from 'react'
import { cn } from '../lib/utils'
import { Badge, Tooltip, type BadgeProps } from './ui'

export function DescribedBadge({
  description,
  children,
  className,
  ...props
}: BadgeProps & { description: string; children: ReactNode }) {
  return (
    <Tooltip content={description} placement="top">
      <Badge {...props} tabIndex={0} className={cn('badge-described', className)}>
        {children}
      </Badge>
    </Tooltip>
  )
}
