import { Line } from 'react-konva'
import { footprintOutline } from '#/domain'
import { canvasTheme } from '../../theme'
import { toFlatPx } from './metrics'
import type { Structure, Viewport } from '#/domain'

/** A column: part of the building, drawn like a wall. */
export function ColumnShape(props: {
  structure: Structure
  viewport: Viewport
  isSelected: boolean
}) {
  return (
    <Line
      points={toFlatPx(footprintOutline(props.structure), props.viewport)}
      closed
      fill={canvasTheme.wall}
      stroke={props.isSelected ? canvasTheme.accent : undefined}
      strokeWidth={2}
    />
  )
}
