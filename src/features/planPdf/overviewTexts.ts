// What is written into the flat on the overview: the sides of the rooms, their names and areas,
// the furniture's names.
import {
  boundingBox,
  doorSwings,
  footprintOutline,
  roomDimensions,
  vec,
  wallPolygon,
} from '#/domain'
import {
  captionObstacles,
  itemsInDrawOrder,
  roomCaptionPoint,
} from '#/features/editor/canvas/roomView'
import { backedText } from './backedText'
import { readableAngle } from './drawDimension'
import { itemMarkPoints } from './itemMarks'
import { TEXT_GAP } from './placeNumbers'
import { cm, itemName, roomArea } from './roomTexts'
import { FONT, INK } from './sheet'
import type { Item, PlanDocument, Room } from '#/domain'
import type { CaptionObstacle } from '#/features/editor/canvas/roomView'
import type { Projection } from './projection'
import type { MeasureText, SheetShape } from './sheet'

/**
 * The length of each side, written along the wall inside the room. A rectangle says each of its
 * two lengths once.
 */
export function sideLengths(
  plan: PlanDocument,
  room: Room,
  { scale, toPaper }: Projection,
  measure: MeasureText,
): SheetShape[] {
  const sides = roomDimensions(plan, room.id)
  const isRectangle =
    sides.length === 4 &&
    sides[0].length === sides[2].length &&
    sides[1].length === sides[3].length
  return (isRectangle ? sides.slice(0, 2) : sides).flatMap((side) => {
    const text = cm(side.length)
    if (measure(text, FONT.dimension, 'regular') + 1 > side.length / scale)
      return []
    const middle = toPaper(vec.scale(vec.add(side.start, side.end), 0.5))
    return backedText(
      {
        kind: 'text',
        text,
        ...vec.sub(middle, vec.scale(side.outward, TEXT_GAP)),
        size: FONT.dimension,
        weight: 'regular',
        color: INK.dimension,
        align: 'center',
        angle: readableAngle(vec.sub(side.end, side.start)),
      },
      measure,
    )
  })
}

export function roomCaption(
  plan: PlanDocument,
  room: Room,
  name: string,
  obstacles: ReadonlyArray<CaptionObstacle>,
  { scale, toPaper }: Projection,
  measure: MeasureText,
): SheetShape[] {
  const area = roomArea(room)
  const width = Math.max(
    measure(name, FONT.body, 'bold'),
    measure(area, FONT.small, 'regular'),
  )
  const height = FONT.body + FONT.small + 1.6
  const at = toPaper(
    roomCaptionPoint(
      room,
      plan.items,
      { width: (width + 1) * scale, depth: height * scale },
      obstacles,
    ),
  )
  const base = { kind: 'text', x: at.x, align: 'center' } as const
  return [
    ...backedText(
      {
        ...base,
        text: name,
        y: at.y - 1.7,
        size: FONT.body,
        weight: 'bold',
        color: INK.text,
      },
      measure,
    ),
    ...backedText(
      {
        ...base,
        text: area,
        y: at.y + 1.9,
        size: FONT.small,
        weight: 'regular',
        color: INK.muted,
      },
      measure,
    ),
  ]
}

/** What a room's name keeps clear of: furniture, partitions, columns and the way of a door. */
export function nameObstacles(plan: PlanDocument): CaptionObstacle[] {
  const solid = [
    ...plan.walls.map(wallPolygon),
    ...plan.structures.map(footprintOutline),
    ...doorSwings(plan).map((swing) => swing.area),
  ]
  return [
    ...captionObstacles(plan.items),
    ...solid.flatMap((outline) => {
      const box = boundingBox(outline)
      return box ? [{ parts: [outline], box }] : []
    }),
  ]
}

interface Extent {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const meet = (a: Extent, b: Extent) =>
  a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY

/** The grounds of the texts written already. */
function groundsOf(shapes: ReadonlyArray<SheetShape>): Extent[] {
  return shapes.flatMap((shape) =>
    shape.kind === 'polygon' ? (boundingBox(shape.points) ?? []) : [],
  )
}

/**
 * The names of the furniture, each where it fits inside its piece and lies over no other text;
 * the piece on top goes first (the table, not the rug under it). The rooms' own sheets name every
 * piece, so a name that has no place here is not lost.
 */
export function itemCaptions(
  items: ReadonlyArray<Item>,
  written: ReadonlyArray<SheetShape>,
  { toPaper }: Projection,
  measure: MeasureText,
): SheetShape[] {
  const size = FONT.small * 0.85
  const taken = groundsOf(written)
  const places = itemMarkPoints(items).map(toPaper)
  return itemsInDrawOrder(items)
    .reverse()
    .flatMap((item): SheetShape[] => {
      const box = boundingBox(footprintOutline(item).map(toPaper))
      const text = itemName(item)
      const width = measure(text, size, 'regular') + 1
      const at = places[items.indexOf(item)]
      const ground = {
        minX: at.x - width / 2,
        maxX: at.x + width / 2,
        minY: at.y - size * 0.7,
        maxY: at.y + size * 0.7,
      }
      const isInside =
        box !== null &&
        ground.minX >= box.minX &&
        ground.maxX <= box.maxX &&
        ground.minY >= box.minY &&
        ground.maxY <= box.maxY
      if (!isInside || taken.some((other) => meet(other, ground))) return []
      taken.push(ground)
      return [
        {
          kind: 'text',
          text,
          ...at,
          size,
          weight: 'regular',
          color: INK.muted,
          align: 'center',
        },
      ]
    })
}
