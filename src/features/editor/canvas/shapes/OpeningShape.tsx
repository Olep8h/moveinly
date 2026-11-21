import { Group, Line } from 'react-konva'
import { openingHostLine, openingSymbol } from '#/domain'
import { canvasTheme } from '../../theme'
import type { Opening, PlanDocument, Viewport } from '#/domain'
import { toFlatPx } from './metrics'

/**
 * A door or window: a gap cut through the wall, with a door leaf and its swing, or a window pane.
 * `tone` is "plan" for an opening of the plan, "selected", or a preview that can or cannot be placed.
 */
export function OpeningShape(props: {
  plan: PlanDocument
  opening: Opening
  viewport: Viewport
  tone: 'plan' | 'selected' | 'draft' | 'blocked'
}) {
  const { plan, opening, viewport, tone } = props
  const line = openingHostLine(plan, opening.host)
  if (!line) return null
  const symbol = openingSymbol(line, opening)
  const color =
    tone === 'plan'
      ? canvasTheme.wall
      : tone === 'blocked'
        ? canvasTheme.invalid
        : canvasTheme.accent
  const isPreview = tone === 'draft' || tone === 'blocked'

  return (
    <Group opacity={isPreview ? 0.7 : 1}>
      <Line
        points={toFlatPx(symbol.polygon, viewport)}
        closed
        fill={canvasTheme.roomFill}
        stroke={color}
        strokeWidth={tone === 'plan' ? 1 : 2}
      />
      {symbol.glass && (
        <Line
          points={toFlatPx(symbol.glass, viewport)}
          stroke={color}
          strokeWidth={1}
        />
      )}
      {symbol.secondGlass && (
        <Line
          points={toFlatPx(symbol.secondGlass, viewport)}
          stroke={color}
          strokeWidth={1}
        />
      )}
      {symbol.pocket && (
        // The slot a pocket door slides into, cut out of the wall beside the opening.
        <Line
          points={toFlatPx(symbol.pocket, viewport)}
          closed
          fill={canvasTheme.roomFill}
          stroke={color}
          strokeWidth={1}
        />
      )}
      {symbol.track && (
        <Line
          points={toFlatPx(symbol.track, viewport)}
          stroke={tone === 'plan' ? canvasTheme.label : color}
          strokeWidth={1}
          dash={[4, 3]}
        />
      )}
      {symbol.arc && (
        <Line
          points={toFlatPx(symbol.arc, viewport)}
          stroke={tone === 'plan' ? canvasTheme.label : color}
          strokeWidth={1}
          dash={[4, 3]}
        />
      )}
      {symbol.leaf && (
        <Line
          points={toFlatPx(symbol.leaf, viewport)}
          stroke={color}
          strokeWidth={2}
        />
      )}
    </Group>
  )
}
