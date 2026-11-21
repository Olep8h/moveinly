import { Group, Rect } from 'react-konva'
import { formatLength, mmToPx } from '#/domain'
import { canvasTheme } from '../../theme'
import { rectFromCorners } from '../roomView'
import type { Viewport } from '#/domain'
import type { DraftRect } from '../../state/editorStore'
import { CenteredText } from './CenteredText'

export function DraftShape(props: {
  draft: DraftRect
  viewport: Viewport
  locale: string
}) {
  const { draft, viewport, locale } = props
  const rect = rectFromCorners(draft.a, draft.b)
  const topLeft = mmToPx(rect, viewport)
  const width = rect.width * viewport.scale
  const height = rect.depth * viewport.scale
  const size = [rect.width, rect.depth]
    .map((mm) => formatLength(mm, { unit: 'cm', locale }))
    .join(' × ')

  return (
    <Group>
      <Rect
        x={topLeft.x}
        y={topLeft.y}
        width={width}
        height={height}
        fill={canvasTheme.draftFill}
        stroke={canvasTheme.accent}
        strokeWidth={1.5}
        dash={[6, 4]}
      />
      <CenteredText
        x={topLeft.x + width / 2}
        y={topLeft.y - 14}
        text={`${size} cm`}
        color={canvasTheme.accent}
        bold
      />
    </Group>
  )
}
