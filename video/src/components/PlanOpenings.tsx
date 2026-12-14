import { COLORS } from '../theme'
import { closedPath, openPath } from './svg'
import type { Point } from '#/domain'
import type { PlanDrawing } from '../plan/drawing'

function mixPoint(a: Point, b: Point, share: number): Point {
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }
}

/**
 * Doors and windows as the editor draws them (`openingSymbol`): the cut through the wall, the
 * panes, a door's leaf and its swing. A door opens from closed as `openings` goes from 0 to 1; a
 * window grows from its middle.
 */
export function PlanOpenings(props: {
  drawing: PlanDrawing
  openings: number[]
  /** Pixels per millimetre, so lines keep their width in pixels. */
  scale: number
}) {
  const px = (pixels: number) => pixels / props.scale
  return props.drawing.openings.map((opening, index) => {
    const shown = props.openings[index] ?? 0
    if (shown <= 0) return null
    const { symbol } = opening
    const cut = (
      <path
        d={closedPath(symbol.polygon)}
        fill={COLORS.room}
        opacity={Math.min(1, shown * 3)}
      />
    )
    if (opening.type === 'window') {
      const middle = symbol.polygon.reduce(
        (sum, p) => ({ x: sum.x + p.x / 4, y: sum.y + p.y / 4 }),
        { x: 0, y: 0 },
      )
      const grow = 0.6 + 0.4 * Math.min(1, shown)
      return (
        <g key={opening.id}>
          {cut}
          <g
            transform={`translate(${middle.x} ${middle.y}) scale(${grow}) translate(${-middle.x} ${-middle.y})`}
            opacity={Math.min(1, shown)}
            fill="none"
            stroke={COLORS.wall}
          >
            <path
              d={closedPath(symbol.polygon)}
              strokeWidth={px(1.5)}
              fill={COLORS.card}
            />
            {[symbol.glass, symbol.secondGlass].map((glass, paneIndex) =>
              glass ? (
                <path
                  key={paneIndex}
                  d={openPath(glass)}
                  strokeWidth={px(1.5)}
                />
              ) : null,
            )}
          </g>
        </g>
      )
    }
    if (!symbol.leaf || !symbol.arc) return <g key={opening.id}>{cut}</g>
    // The arc runs from the leaf open to closed: the tip goes back along it as the door opens.
    const arc = symbol.arc
    const along = (1 - Math.min(1, shown)) * (arc.length - 1)
    const at = Math.floor(along)
    const tip = mixPoint(
      arc[at],
      arc[Math.min(arc.length - 1, at + 1)],
      along - at,
    )
    const swept = [tip, ...arc.slice(at + 1)]
    const hinge = symbol.leaf[0]
    return (
      <g key={opening.id}>
        {cut}
        <path
          d={openPath(swept)}
          fill="none"
          stroke={COLORS.body}
          strokeWidth={px(1.2)}
          opacity={Math.min(1, shown)}
        />
        <path
          d={openPath([hinge, tip])}
          stroke={COLORS.wall}
          strokeWidth={px(3)}
          strokeLinecap="round"
          opacity={Math.min(1, shown * 2)}
        />
      </g>
    )
  })
}
