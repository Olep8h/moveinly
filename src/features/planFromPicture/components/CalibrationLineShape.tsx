import { useEffect, useRef } from 'react'
import { m } from '#/paraglide/messages'
import { endStep, moveEnd } from '../calibrationLine'
import type { CalibrationLineState } from '../useCalibrationLine'
import type { Point } from '#/domain'
import type { Size } from '../tiles'

/**
 * The line being marked to set the scale, with its two ends: each end can be focused and moved
 * with the arrow keys (Shift for bigger steps), as the keyboard's way to mark it, or dragged. On a
 * touch screen an end can be taken anywhere within 22 px of its middle (an invisible ring of
 * 44 px; mobile audit, finding 18); with a mouse only the drawn end takes it, so a click beside
 * it still starts a new line.
 */
export function CalibrationLineShape(props: {
  calibration: CalibrationLineState
  sheet: Size
  /** A sheet pixel per 2.5 pixels of the screen. */
  unit: number
  /** A point of the screen on the sheet; null before the figure is measured. */
  toSheet: (clientX: number, clientY: number) => Point | null
}) {
  const { line, placed } = props.calibration
  const { unit, sheet } = props
  const first = useRef<SVGGElement>(null)
  // The button that placed the line is gone: the focus goes to the line's first end.
  useEffect(() => {
    if (placed > 0) first.current?.focus()
  }, [placed])
  const ends = (['a', 'b'] as const).flatMap((end) => {
    const point = line[end]
    return point ? [{ end, point }] : []
  })
  return (
    <g>
      {line.a && line.b && (
        <line
          x1={line.a.x}
          y1={line.a.y}
          x2={line.b.x}
          y2={line.b.y}
          stroke="#0066c0"
          strokeWidth={unit * 1.2}
        />
      )}
      {ends.map(({ end, point }) => (
        <g
          key={end}
          ref={end === 'a' ? first : undefined}
          role="slider"
          tabIndex={0}
          aria-label={
            end === 'a' ? m.picture_line_start() : m.picture_line_end()
          }
          aria-valuemin={0}
          aria-valuemax={sheet.width}
          aria-valuenow={point.x}
          aria-valuetext={m.picture_line_at({ x: point.x, y: point.y })}
          className="cursor-grab outline-none active:cursor-grabbing [&:focus-visible>circle:last-child]:stroke-[#111111]"
          // Pressing an end neither marks a point nor moves the view: it takes the end.
          onPointerDown={(event) => {
            event.stopPropagation()
            event.currentTarget.setPointerCapture(event.pointerId)
            event.currentTarget.focus()
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
            event.stopPropagation()
            const to = props.toSheet(event.clientX, event.clientY)
            if (to) props.calibration.moveEnd(end, to)
          }}
          onKeyDown={(event) => {
            const moved = moveEnd(
              point,
              event.key,
              endStep(sheet, event.shiftKey),
              sheet,
            )
            if (!moved) return
            event.preventDefault()
            props.calibration.moveEnd(end, moved)
          }}
        >
          <circle
            cx={point.x}
            cy={point.y}
            r={unit * 8.8}
            fill="transparent"
            className="pointer-coarse:pointer-events-auto pointer-events-none"
          />
          <circle
            cx={point.x}
            cy={point.y}
            r={unit * 3}
            fill="#ffffff"
            stroke="#0066c0"
            strokeWidth={unit * 1.2}
          />
        </g>
      ))}
    </g>
  )
}
