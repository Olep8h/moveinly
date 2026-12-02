import { useMemo } from 'react'
import { Layer, Line } from 'react-konva'
import { canvasTheme } from '../theme'
import { ghostShapes } from './ghostShapes'
import { toFlatPx } from './shapes/metrics'
import type { PlanDocument, Viewport } from '#/domain'
import type { CatalogueGhost } from '../state/types'

/** How strongly a tone is drawn: the set of "Furnish within a budget" stays behind the one in hand. */
const OPACITY = { active: 1, set: 0.45 } as const

/**
 * Catalogue products where they would stand if chosen (their ghosts): an outline with a light
 * fill, and what they would clash with outlined in the error colour. `active` is the product
 * under the pointer or the focus; `set` is a whole proposed set, drawn faintly. It never takes
 * the pointer.
 */
export function GhostLayer(props: {
  plan: PlanDocument
  ghosts: CatalogueGhost[]
  tone: 'active' | 'set'
  viewport: Viewport
}) {
  const { plan, ghosts, tone, viewport } = props
  const shapes = useMemo(
    () =>
      ghosts.flatMap((ghost) => {
        const drawn = ghostShapes(plan, ghost)
        return drawn ? [{ itemId: ghost.itemId, ...drawn }] : []
      }),
    [plan, ghosts],
  )
  if (shapes.length === 0) return null
  return (
    <Layer listening={false} opacity={OPACITY[tone]}>
      {shapes.flatMap((shape) =>
        shape.clashes.map((polygon, index) => (
          <Line
            key={`${shape.itemId}-clash-${index}`}
            points={toFlatPx(polygon, viewport)}
            closed
            fill={canvasTheme.ghostClashFill}
            stroke={canvasTheme.ghostClash}
            strokeWidth={2}
          />
        )),
      )}
      {shapes.map((shape) => (
        <Line
          key={shape.itemId}
          points={toFlatPx(shape.outline, viewport)}
          closed
          fill={canvasTheme.ghostFill}
          stroke={canvasTheme.ghostStroke}
          strokeWidth={2}
          dash={[6, 4]}
        />
      ))}
    </Layer>
  )
}
