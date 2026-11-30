import { useMemo } from 'react'
import { Layer, Line } from 'react-konva'
import { canvasTheme } from '../theme'
import { ghostShapes } from './ghostShapes'
import { toFlatPx } from './shapes/metrics'
import type { PlanDocument, Viewport } from '#/domain'
import type { CatalogueGhost } from '../state/types'

/**
 * A catalogue product where it would stand if chosen (its ghost): an outline with a light fill,
 * and what it would clash with outlined in the error colour. It never takes the pointer.
 */
export function GhostLayer(props: {
  plan: PlanDocument
  ghost: CatalogueGhost
  viewport: Viewport
}) {
  const { plan, ghost, viewport } = props
  const shapes = useMemo(() => ghostShapes(plan, ghost), [plan, ghost])
  if (!shapes) return null
  return (
    <Layer listening={false}>
      {shapes.clashes.map((polygon, index) => (
        <Line
          key={index}
          points={toFlatPx(polygon, viewport)}
          closed
          fill={canvasTheme.ghostClashFill}
          stroke={canvasTheme.ghostClash}
          strokeWidth={2}
        />
      ))}
      <Line
        points={toFlatPx(shapes.outline, viewport)}
        closed
        fill={canvasTheme.ghostFill}
        stroke={canvasTheme.ghostStroke}
        strokeWidth={2}
        dash={[6, 4]}
      />
    </Layer>
  )
}
