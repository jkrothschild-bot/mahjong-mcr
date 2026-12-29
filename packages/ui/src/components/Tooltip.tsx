import { cloneElement, useId, useRef, useState, type FocusEventHandler, type MouseEventHandler, type ReactElement } from 'react'
import { createPortal } from 'react-dom'

interface TooltipChildProps {
  'aria-describedby'?: string
  onMouseEnter?: MouseEventHandler<HTMLElement>
  onMouseLeave?: MouseEventHandler<HTMLElement>
  onFocus?: FocusEventHandler<HTMLElement>
  onBlur?: FocusEventHandler<HTMLElement>
}

export interface TooltipProps {
  // For a trigger whose own menu is open, so the two never overlap.
  hidden?: boolean
  content: string
  children: ReactElement<TooltipChildProps>
}

interface Position { top: number; left: number; transform: string }

function positionFor(element: HTMLElement): Position {
  const rect = element.getBoundingClientRect()
  const viewportWidth = window.innerWidth
  if (rect.left < 180) return { top: rect.bottom + 6, left: Math.max(8, rect.left), transform: 'none' }
  if (rect.right > viewportWidth - 180) return { top: rect.bottom + 6, left: Math.min(viewportWidth - 8, rect.right), transform: 'translateX(-100%)' }
  return { top: rect.bottom + 6, left: rect.left + rect.width / 2, transform: 'translateX(-50%)' }
}

// Portalled so the toolbar's deliberate overflow clipping/scrolling cannot
// clip the explanation or make it participate in layout. Hover is additive;
// focus uses the same tooltip without changing touch/click behaviour.
export function Tooltip({ content, children, hidden = false }: TooltipProps) {
  const id = useId()
  const [position, setPosition] = useState<Position | null>(null)
  const hovered = useRef(false)
  const focused = useRef(false)
  const describedBy = [children.props['aria-describedby'], id].filter(Boolean).join(' ')
  const open = (element: HTMLElement) => setPosition(positionFor(element))
  const closeIfInactive = () => {
    if (!hovered.current && !focused.current) setPosition(null)
  }

  const child = cloneElement(children, {
    'aria-describedby': describedBy,
    onMouseEnter: (event) => {
      children.props.onMouseEnter?.(event)
      hovered.current = true
      open(event.currentTarget)
    },
    onMouseLeave: (event) => {
      children.props.onMouseLeave?.(event)
      hovered.current = false
      closeIfInactive()
    },
    onFocus: (event) => {
      children.props.onFocus?.(event)
      focused.current = true
      open(event.currentTarget)
    },
    onBlur: (event) => {
      children.props.onBlur?.(event)
      focused.current = false
      closeIfInactive()
    },
  })

  return <>{child}{position && !hidden && createPortal(
    <div
      id={id}
      role="tooltip"
      style={position}
      className="pointer-events-none fixed z-[100] max-w-80 rounded-md border border-neutral-600 bg-neutral-950 px-2.5 py-1.5 text-xs leading-relaxed whitespace-normal text-neutral-100 shadow-lg"
    >
      {content}
    </div>,
    document.body,
  )}</>
}
