import { m } from '#/paraglide/messages'
import { revealStep } from './revealStep'
import type { RevealContent } from './revealContent'

/**
 * Where each room's name stands (its first line; the area goes under it), in the order of
 * `revealContent`'s areas. Two lines, so the longer Czech names stay clear of the walls.
 */
const ROOMS = [
  { name: m.editor_category_living, x: 185, y: 152 },
  { name: m.editor_category_bedroom, x: 455, y: 200 },
  { name: m.editor_category_kitchen, x: 126, y: 270 },
  { name: m.editor_category_hall, x: 300, y: 312 },
  { name: m.editor_category_bathroom, x: 440, y: 356 },
] as const

/** The rooms' names and areas on the home page's plan (H1). */
export function RevealRooms(props: { content: RevealContent }) {
  // Each name in a group: Safari scales an SVG `text` about the picture's corner, not its own box.
  return ROOMS.map(({ name, x, y }, index) => (
    <g key={index} className="home-label">
      <text
        {...revealStep('name', index)}
        x={x}
        y={y}
        textAnchor="middle"
        fontSize="12"
        className="fill-muted-foreground font-medium"
      >
        {name()}
        <tspan x={x} dy="14" fontSize="11" className="tabular-nums">
          {props.content.areas[index]}
        </tspan>
      </text>
    </g>
  ))
}
