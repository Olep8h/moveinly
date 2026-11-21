import { Circle, Group, Line } from 'react-konva'
import { formatLength, mmToPx, pointsEqual, vec } from '#/domain'
import { canvasTheme } from '../../theme'
import type { Viewport } from '#/domain'
import type { DraftPolygon } from '../../state/editorStore'
import { toFlatPx } from './metrics'
import { CenteredText } from './CenteredText'

/** The room being drawn corner by corner: placed corners, and a preview up to the pointer. */
export function DraftPolygonShape(props: {
  draft: DraftPolygon
  viewport: Viewport
  locale: string
}) {
  const { draft, viewport, locale } = props
  const color = draft.isInvalid ? canvasTheme.invalid : canvasTheme.accent
  const last = draft.points.at(-1)
  const path =
    draft.cursor && last && !pointsEqual(draft.cursor, last)
      ? [...draft.points, draft.cursor]
      : draft.points
  const cursorPx = draft.cursor ? mmToPx(draft.cursor, viewport) : null
  const segmentLength =
    draft.cursor && last ? vec.distance(last, draft.cursor) : 0

  return (
    <Group>
      {path.length >= 3 && (
        <Line
          points={toFlatPx(path, viewport)}
          closed
          fill={canvasTheme.draftFill}
        />
      )}
      <Line
        points={toFlatPx(path, viewport)}
        stroke={color}
        strokeWidth={1.5}
        dash={[6, 4]}
      />
      {draft.points.map((point, index) => {
        const px = mmToPx(point, viewport)
        // The first corner is the target for closing the shape.
        const isClosingTarget = index === 0 && draft.points.length >= 3
        return (
          <Circle
            key={index}
            x={px.x}
            y={px.y}
            radius={isClosingTarget ? 6 : 3.5}
            fill={canvasTheme.roomFill}
            stroke={color}
            strokeWidth={isClosingTarget ? 2 : 1.5}
          />
        )
      })}
      {cursorPx && segmentLength > 0 && (
        <CenteredText
          x={cursorPx.x}
          y={cursorPx.y - 18}
          text={formatLength(segmentLength, {
            unit: 'cm',
            locale,
            withUnit: true,
          })}
          color={color}
          bold
        />
      )}
    </Group>
  )
}
