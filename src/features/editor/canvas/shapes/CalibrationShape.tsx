import { Circle, Group, Line } from 'react-konva'
import { formatLength, mmToPx, vec } from '#/domain'
import { canvasTheme } from '../../theme'
import type { Viewport } from '#/domain'
import type { Calibration } from '../../state/editorStore'
import { CenteredText } from './CenteredText'

/** The distance being measured on the plan image: a line with a mark at each end. */
export function CalibrationShape(props: {
  calibration: Calibration
  viewport: Viewport
  locale: string
}) {
  const { calibration, viewport, locale } = props
  const end = calibration.b ?? calibration.cursor
  if (!calibration.a) return null
  const a = mmToPx(calibration.a, viewport)
  const b = end ? mmToPx(end, viewport) : a
  const lengthMm = end ? vec.distance(calibration.a, end) : 0

  return (
    <Group>
      <Line
        points={[a.x, a.y, b.x, b.y]}
        stroke={canvasTheme.accent}
        strokeWidth={2}
        dash={calibration.b ? undefined : [6, 4]}
      />
      {[a, b].map((point, index) => (
        <Circle
          key={index}
          x={point.x}
          y={point.y}
          radius={4}
          fill={canvasTheme.roomFill}
          stroke={canvasTheme.accent}
          strokeWidth={2}
        />
      ))}
      {/* Once both ends are set, the length is asked for in an HTML prompt at this spot. */}
      {!calibration.b && lengthMm > 0 && (
        <CenteredText
          x={b.x}
          y={b.y - 18}
          text={formatLength(lengthMm, { unit: 'cm', locale, withUnit: true })}
          color={canvasTheme.accent}
          bold
        />
      )}
    </Group>
  )
}
