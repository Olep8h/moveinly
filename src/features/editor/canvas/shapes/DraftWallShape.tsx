import { Group, Line } from 'react-konva'
import { formatLength, mmToPx, vec, wallPolygon } from '#/domain'
import { canvasTheme } from '../../theme'
import type { Viewport } from '#/domain'
import type { DraftWall } from '../../state/editorStore'
import { toFlatPx } from './metrics'
import { CenteredText } from './CenteredText'

/** The free wall being drawn: its outline and its length next to the pointer. */
export function DraftWallShape(props: {
  draft: DraftWall
  thickness: number
  viewport: Viewport
  locale: string
}) {
  const { draft, viewport, locale } = props
  const polygon = wallPolygon({ ...draft, thickness: props.thickness })
  if (polygon.length === 0) return null
  const end = mmToPx(draft.b, viewport)
  return (
    <Group>
      <Line
        points={toFlatPx(polygon, viewport)}
        closed
        fill={canvasTheme.draftFill}
        stroke={canvasTheme.accent}
        strokeWidth={1.5}
        dash={[6, 4]}
      />
      <CenteredText
        x={end.x}
        y={end.y - 18}
        text={formatLength(vec.distance(draft.a, draft.b), {
          unit: 'cm',
          locale,
          withUnit: true,
        })}
        color={canvasTheme.accent}
        bold
      />
    </Group>
  )
}
