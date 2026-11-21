import { Line } from 'react-konva'
import { wallPolygon } from '#/domain'
import { canvasTheme } from '../../theme'
import type { Viewport, Wall } from '#/domain'
import { toFlatPx } from './metrics'

/** A free wall or partition. */
export function FreeWallShape(props: {
  wall: Wall
  viewport: Viewport
  isSelected: boolean
}) {
  const polygon = wallPolygon(props.wall)
  if (polygon.length === 0) return null
  return (
    <Line
      points={toFlatPx(polygon, props.viewport)}
      closed
      fill={canvasTheme.wall}
      stroke={props.isSelected ? canvasTheme.accent : undefined}
      strokeWidth={2}
    />
  )
}
