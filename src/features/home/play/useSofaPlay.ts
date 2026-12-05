import { useMemo, useRef, useState } from 'react'
import { SOFA_START, moveSofa, sofaVerdict } from './sofaPlay'
import type { Point } from '#/domain'
import type { KeyboardEvent, PointerEvent } from 'react'

/** An arrow key moves the sofa 10 cm, with Shift 50 cm (in the picture's pixels). */
const STEP_PX = 8
const BIG_STEP_PX = 40
const ARROWS: Partial<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/** A pointer's place in the picture's own units (its view box). */
function inPicture(event: PointerEvent<SVGGElement>): Point {
  const svg = event.currentTarget.ownerSVGElement
  const box = svg?.getBoundingClientRect()
  const view = svg?.viewBox.baseVal
  if (!box || !view || box.width === 0 || box.height === 0)
    return { x: 0, y: 0 }
  return {
    x: ((event.clientX - box.left) * view.width) / box.width,
    y: ((event.clientY - box.top) * view.height) / box.height,
  }
}

/** H2: the sofa that can be moved on the home page's plan, and whether it fits where it is. */
export function useSofaPlay() {
  const [sofa, setSofa] = useState(SOFA_START)
  const [moved, setMoved] = useState(false)
  const verdict = useMemo(() => sofaVerdict(sofa), [sofa])
  const drag = useRef<{ pointerId: number; last: Point } | null>(null)

  const moveBy = (delta: Point) => {
    setSofa((current) => moveSofa(current, delta))
    setMoved(true)
  }

  return {
    sofa,
    verdict,
    moved,
    onPointerDown(event: PointerEvent<SVGGElement>) {
      if (event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { pointerId: event.pointerId, last: inPicture(event) }
    },
    onPointerMove(event: PointerEvent<SVGGElement>) {
      const current = drag.current
      if (current?.pointerId !== event.pointerId) return
      const point = inPicture(event)
      moveBy({ x: point.x - current.last.x, y: point.y - current.last.y })
      current.last = point
    },
    onPointerUp() {
      drag.current = null
    },
    onKeyDown(event: KeyboardEvent<SVGGElement>) {
      const arrow = ARROWS[event.key]
      if (!arrow) return
      event.preventDefault()
      const step = event.shiftKey ? BIG_STEP_PX : STEP_PX
      moveBy({ x: arrow.x * step, y: arrow.y * step })
    },
  }
}
