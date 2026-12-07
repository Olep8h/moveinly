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
  const { line } = props.calibration
  const { unit, sheet } = props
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
          role="button"
          tabIndex={0}
          aria-label={
            end === 'a' ? m.picture_line_start() : m.picture_line_end()
          }
          cx={point.x}
          cy={point.y}
          r={unit * 3}
          fill="#ffffff"
          stroke="#0066c0"
          strokeWidth={unit * 1.2}
          className="focus-visible:stroke-[#111111] outline-none"
          onClick={(event) => event.stopPropagation()}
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
