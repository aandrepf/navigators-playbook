import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../../lib/utils'

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right'

export interface TooltipProps {
  content: ReactNode
  placement?: TooltipPlacement
  disabled?: boolean
  wrapperClassName?: string
  children: ReactElement | ReactNode
}

type TriggerChildProps = {
  disabled?: boolean
  'aria-describedby'?: string
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
}

const TOOLTIP_OFFSET = 8
const VIEWPORT_PADDING = 8
const ARROW_SIZE = 8
const ARROW_HALF = ARROW_SIZE / 2
const ARROW_EDGE_INSET = 10

function clamp(value: number, min: number, max: number): number {
  if (max <= min) {
    return min
  }
  return Math.min(Math.max(value, min), max)
}

function positionTooltipElement(
  anchor: Element,
  tooltip: HTMLElement,
  arrow: HTMLElement | null,
  preferred: TooltipPlacement,
): void {
  const anchorRect = anchor.getBoundingClientRect()
  const tipWidth = tooltip.offsetWidth
  const tipHeight = tooltip.offsetHeight
  const vw = window.innerWidth
  const vh = window.innerHeight

  const spaceTop = anchorRect.top - VIEWPORT_PADDING
  const spaceBottom = vh - VIEWPORT_PADDING - anchorRect.bottom
  const spaceLeft = anchorRect.left - VIEWPORT_PADDING
  const spaceRight = vw - VIEWPORT_PADDING - anchorRect.right
  const hasMeasuredGeometry =
    anchorRect.width > 0 || anchorRect.height > 0 || tipWidth > 0 || tipHeight > 0

  let actual: TooltipPlacement = preferred
  if (hasMeasuredGeometry) {
    if (preferred === 'top' && spaceTop < tipHeight + TOOLTIP_OFFSET && spaceBottom > spaceTop) {
      actual = 'bottom'
    } else if (
      preferred === 'bottom' &&
      spaceBottom < tipHeight + TOOLTIP_OFFSET &&
      spaceTop > spaceBottom
    ) {
      actual = 'top'
    } else if (
      preferred === 'left' &&
      spaceLeft < tipWidth + TOOLTIP_OFFSET &&
      spaceRight > spaceLeft
    ) {
      actual = 'right'
    } else if (
      preferred === 'right' &&
      spaceRight < tipWidth + TOOLTIP_OFFSET &&
      spaceLeft > spaceRight
    ) {
      actual = 'left'
    }
  }

  let top = 0
  let left = 0

  switch (actual) {
    case 'top':
      top = anchorRect.top - TOOLTIP_OFFSET - tipHeight
      left = anchorRect.left + anchorRect.width / 2 - tipWidth / 2
      break
    case 'bottom':
      top = anchorRect.bottom + TOOLTIP_OFFSET
      left = anchorRect.left + anchorRect.width / 2 - tipWidth / 2
      break
    case 'left':
      top = anchorRect.top + anchorRect.height / 2 - tipHeight / 2
      left = anchorRect.left - TOOLTIP_OFFSET - tipWidth
      break
    case 'right':
      top = anchorRect.top + anchorRect.height / 2 - tipHeight / 2
      left = anchorRect.right + TOOLTIP_OFFSET
      break
  }

  const clampedTop = clamp(top, VIEWPORT_PADDING, vh - VIEWPORT_PADDING - tipHeight)
  const clampedLeft = clamp(left, VIEWPORT_PADDING, vw - VIEWPORT_PADDING - tipWidth)

  tooltip.setAttribute('data-placement', actual)
  tooltip.style.top = `${Math.round(clampedTop)}px`
  tooltip.style.left = `${Math.round(clampedLeft)}px`
  tooltip.style.visibility = 'visible'
  tooltip.style.opacity = '1'

  if (arrow) {
    arrow.style.top = ''
    arrow.style.bottom = ''
    arrow.style.left = ''
    arrow.style.right = ''

    if (actual === 'top' || actual === 'bottom') {
      const anchorCenterX = anchorRect.left + anchorRect.width / 2
      const relativeCenterX = clamp(
        anchorCenterX - clampedLeft,
        ARROW_EDGE_INSET,
        tipWidth - ARROW_EDGE_INSET,
      )
      arrow.style.left = `${Math.round(relativeCenterX - ARROW_HALF)}px`
      if (actual === 'top') {
        arrow.style.bottom = `-${ARROW_HALF}px`
      } else {
        arrow.style.top = `-${ARROW_HALF}px`
      }
    } else {
      const anchorCenterY = anchorRect.top + anchorRect.height / 2
      const relativeCenterY = clamp(
        anchorCenterY - clampedTop,
        ARROW_EDGE_INSET,
        tipHeight - ARROW_EDGE_INSET,
      )
      arrow.style.top = `${Math.round(relativeCenterY - ARROW_HALF)}px`
      if (actual === 'left') {
        arrow.style.right = `-${ARROW_HALF}px`
      } else {
        arrow.style.left = `-${ARROW_HALF}px`
      }
    }
  }
}

export function Tooltip({
  content,
  placement = 'top',
  disabled = false,
  wrapperClassName,
  children,
}: TooltipProps) {
  const [anchorEl, setAnchorEl] = useState<Element | null>(null)
  const tooltipRef = useRef<HTMLSpanElement | null>(null)
  const arrowRef = useRef<HTMLSpanElement | null>(null)
  const tooltipId = useId()

  const hasContent =
    content !== null && content !== undefined && content !== false && content !== ''
  const isVisible = Boolean(anchorEl) && !disabled && hasContent

  useLayoutEffect(() => {
    if (!isVisible || !anchorEl || !tooltipRef.current) {
      return
    }

    const update = () => {
      if (!tooltipRef.current) {
        return
      }
      positionTooltipElement(anchorEl, tooltipRef.current, arrowRef.current, placement)
    }

    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)

    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null
    observer?.observe(anchorEl)
    observer?.observe(tooltipRef.current)

    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      observer?.disconnect()
    }
  }, [isVisible, anchorEl, content, placement])

  useEffect(() => {
    if (!isVisible) {
      return
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setAnchorEl(null)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isVisible])

  if (!hasContent) {
    return <>{children}</>
  }

  const childElement = isValidElement<TriggerChildProps>(children) ? children : null
  const needsWrapper =
    Boolean(wrapperClassName) || !childElement || Boolean(childElement.props.disabled)

  const handleOpen = (element: Element) => {
    if (!disabled) {
      setAnchorEl(element)
    }
  }

  const handleClose = () => {
    setAnchorEl(null)
  }

  let triggerNode: ReactNode

  if (!needsWrapper && childElement) {
    const existingDescribedBy = childElement.props['aria-describedby']
    const childOnMouseEnter = childElement.props.onMouseEnter
    const childOnMouseLeave = childElement.props.onMouseLeave
    const childOnFocus = childElement.props.onFocus
    const childOnBlur = childElement.props.onBlur
    const mergedDescribedBy = isVisible
      ? existingDescribedBy
        ? `${existingDescribedBy} ${tooltipId}`
        : tooltipId
      : existingDescribedBy

    triggerNode = cloneElement(childElement, {
      'aria-describedby': mergedDescribedBy,
      onMouseEnter: (event: MouseEvent<HTMLElement>) => {
        handleOpen(event.currentTarget)
        childOnMouseEnter?.(event)
      },
      onMouseLeave: (event: MouseEvent<HTMLElement>) => {
        handleClose()
        childOnMouseLeave?.(event)
      },
      onFocus: (event: FocusEvent<HTMLElement>) => {
        handleOpen(event.currentTarget)
        childOnFocus?.(event)
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        handleClose()
        childOnBlur?.(event)
      },
    })
  } else {
    triggerNode = (
      <span
        className={cn('ui-tooltip-trigger', wrapperClassName)}
        aria-describedby={isVisible ? tooltipId : undefined}
        onMouseEnter={(event) => handleOpen(event.currentTarget)}
        onMouseLeave={handleClose}
        onFocus={(event) => handleOpen(event.currentTarget)}
        onBlur={handleClose}
      >
        {children}
      </span>
    )
  }

  return (
    <>
      {triggerNode}
      {isVisible &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            data-slot="tooltip"
            data-placement={placement}
            className="ui-tooltip"
            style={{ visibility: 'hidden', opacity: 0 }}
          >
            <span className="ui-tooltip__content">{content}</span>
            <span
              ref={arrowRef}
              data-slot="tooltip-arrow"
              className="ui-tooltip__arrow"
              aria-hidden="true"
            />
          </span>,
          document.body,
        )}
    </>
  )
}
