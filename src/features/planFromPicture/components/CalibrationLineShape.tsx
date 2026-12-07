import { useEffect, useRef } from 'react'
import { m } from '#/paraglide/messages'
import { endStep, moveEnd } from '../calibrationLine'
import type { CalibrationLineState } from '../useCalibrationLine'
import type { Size } from '../tiles'

/**
 * The line being marked to set the scale, with its two ends: each end can be focused and moved
 * with the arrow keys (Shift for bigger steps), as the keyboard's way to mark it.
 */
export function CalibrationLineShape(props: {
  calibration: CalibrationLineState
  sheet: Size
  unit: number
}) {
  const { line, placed } = props.calibration
  const { unit, sheet } = props
  const first = useRef<SVGCircleElement>(null)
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
        <circle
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
          cx={point.x}
          cy={point.y}
          r={unit * 3}
          fill="#ffffff"
          stroke="#0066c0"
          strokeWidth={unit * 1.2}
          className="focus-visible:stroke-[#111111] outline-none"
          // Pressing an end neither marks a point nor moves the view.
          onPointerDown={(event) => event.stopPropagation()}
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
        />
      ))}
    </g>
  )
}
