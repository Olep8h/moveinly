import { planPreview } from '../planPreview'
import type { PlanDocument, Point } from '#/domain'

function toPoints(points: ReadonlyArray<Point>): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ')
}

/**
 * A small picture of a plan: rooms, walls and furniture, drawn to scale.
 * Decorative: the text next to it says what the project is.
 */
export function PlanThumbnail(props: {
  plan: PlanDocument
  className?: string
}) {
  const preview = planPreview(props.plan)
  if (!preview) return null
  const { viewBox } = preview

  return (
    <svg
      aria-hidden="true"
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      preserveAspectRatio="xMidYMid meet"
      className={props.className}
    >
      {preview.rooms.map((room, index) => (
        <g key={index}>
          {room.walls.map((wall, wallIndex) => (
            <polygon
              key={wallIndex}
              points={toPoints(wall)}
              className="fill-foreground stroke-foreground"
              // Hides the hairline seams where wall pieces meet in a corner.
              strokeWidth={viewBox.width / 400}
            />
          ))}
          <polygon points={toPoints(room.floor)} className="fill-card" />
        </g>
      ))}
      {preview.items.map((item, index) => (
        <polygon
          key={index}
          points={toPoints(item.outline)}
          fill={item.color}
          className="stroke-foreground/40"
          strokeWidth={viewBox.width / 300}
        />
      ))}
      {preview.walls.map((wall, index) => (
        <polygon
          key={index}
          points={toPoints(wall)}
          className="fill-foreground"
        />
      ))}
    </svg>
  )
}
