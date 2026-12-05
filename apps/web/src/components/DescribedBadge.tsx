import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../lib/utils'
import { Badge, type BadgeProps } from './ui'

type Coords = {
  top: number
  left: number
}

function placeNearBadge(anchor: HTMLElement, tooltip: HTMLElement | null): Coords {
  const rect = anchor.getBoundingClientRect()
  const gap = 6
  const tipHeight = tooltip?.offsetHeight ?? 28
  const tipWidth = tooltip?.offsetWidth ?? 0
  let top = rect.bottom + gap
  if (top + tipHeight > window.innerHeight - 8) {
    top = Math.max(8, rect.top - gap - tipHeight)
  }
  let left = rect.left
  if (tipWidth > 0 && left + tipWidth > window.innerWidth - 8) {
    left = Math.max(8, window.innerWidth - 8 - tipWidth)
  }
  return { top, left }
}

export function DescribedBadge({
  description,
  children,
  className,
  ...props
}: BadgeProps & { description: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<Coords | null>(null)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const tooltipId = useId()

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      return
    }
    const update = () => {
      if (!anchorRef.current) {
        return
      }
      setCoords(placeNearBadge(anchorRef.current, tooltipRef.current))
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [open, description])

  return (
    <Badge
      {...props}
      ref={anchorRef}
      tabIndex={0}
      className={cn('badge-described', className)}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open &&
        createPortal(
          <span
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            className="badge-description"
            style={
              coords
                ? { top: coords.top, left: coords.left }
                : { visibility: 'hidden' }
            }
          >
            {description}
          </span>,
          document.body,
        )}
    </Badge>
  )
}
