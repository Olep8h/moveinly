import { Line } from 'react-konva'
import { footprintOutline } from '#/domain'
import { canvasTheme } from '../../theme'
import { toFlatPx } from './metrics'
import type { Item, Viewport } from '#/domain'

/**
 * A piece hidden whole under a taller one (a pouf under a sofa, `hiddenItemIds`): its outline is
 * drawn dashed over the top, so the plan shows something is there; in the warning's colour when
 * the piece is flagged.
 */
export function HiddenItemOutline(props: {
  item: Item
  viewport: Viewport
  color: string | null
}) {
  return (
    <Line
      points={toFlatPx(footprintOutline(props.item), props.viewport)}
      closed
      stroke={props.color ?? canvasTheme.hiddenItemOutline}
      strokeWidth={1.5}
      dash={[6, 4]}
    />
  )
}
