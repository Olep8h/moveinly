// A room on a sheet of its own: larger, with every size a person takes a tape measure for, and
// beside it the list of its furniture and of its doors and windows.
import {
  boundingBox,
  doorSwingArea,
  footprintOutline,
  isOutdoorKind,
  itemsInRoom,
  openingHostLine,
  pointOnHost,
  polygonContainsPoint,
  roomDimensions,
  roomOpenings,
  roomOuterOutline,
  wallDimensions,
  wallsInRoom,
} from '#/domain'
import { m } from '#/paraglide/messages'
import {
  drawBuilding,
  drawItems,
  drawOpenings,
  solidOutlines,
} from './drawPlan'
import { AROUND_ROOM, drawSide, hasRoomOutside } from './drawSide'
import { itemMarkPoints } from './itemMarks'
import { flowLists } from './lists'
import {
  MARK_RADIUS,
  drawMark,
  letterOf,
  markOutline,
  spreadMarks,
} from './marks'
import { listLayout, roomLayout } from './paper'
import { placeNumbers } from './placeNumbers'
import { projectionInto } from './projection'
import {
  cm,
  itemDetails,
  itemName,
  openingName,
  openingSize,
  roomArea,
} from './roomTexts'
import type { PlanDocument, Point, Room } from '#/domain'
import type { List } from './lists'
import type { SheetDraft } from './overviewSheet'
import type { MeasureText, SheetShape } from './sheet'

/** What of the plan is this room: its walls, the partitions and columns in it, its furniture. */
function roomAlone(plan: PlanDocument, room: Room) {
  return {
    wallThickness: plan.wallThickness,
    rooms: [room],
    walls: wallsInRoom(plan, room.id),
    structures: plan.structures.filter((column) =>
      polygonContainsPoint(room.points, { x: column.x, y: column.y }),
    ),
    items: itemsInRoom(plan, room.id),
  }
}

/** A room's sheet, and more sheets when its lists are longer than the first. */
export function roomSheets(
  plan: PlanDocument,
  room: Room,
  name: string,
  measure: MeasureText,
): SheetDraft[] {
  const alone = roomAlone(plan, room)
  const outline = roomOuterOutline(room, plan.wallThickness)
  const openings = roomOpenings(plan, room.id)
  const bounds = boundingBox([
    ...room.points,
    ...outline,
    ...alone.items.flatMap(footprintOutline),
    // A door may open out of the room.
    ...openings.flatMap((opening) => {
      const line = openingHostLine(plan, opening.host)
      return line ? doorSwingArea(line, opening) : []
    }),
  ])
  if (!bounds) return []
  const layout = roomLayout(
    {
      width: bounds.maxX - bounds.minX,
      height: bounds.maxY - bounds.minY,
    },
    AROUND_ROOM,
  )
  const { scale } = layout
  const projection = projectionInto(bounds, scale, layout.drawing)
  // A letter stands in the room, right before its door or window.
  const doorPlaces = openings.map((opening): Point => {
    const line = openingHostLine(plan, opening.host)
    if (!line) return projection.toPaper(room.points[0])
    const middle = opening.offset + opening.width / 2
    const away = (MARK_RADIUS + 1) * scale
    const sides = [line.bandFrom - away, line.bandTo + away].map((across) =>
      pointOnHost(line, middle, across),
    )
    return projection.toPaper(
      sides.find((point) => polygonContainsPoint(room.points, point)) ??
        sides[0],
    )
  })
  const letters = spreadMarks(doorPlaces)
  const numbers = spreadMarks(
    itemMarkPoints(alone.items).map(projection.toPaper),
    letters,
  )

  const partitions = alone.walls.flatMap(
    (wall) => wallDimensions(plan, wall.id) ?? [],
  )
  const sizes = [
    ...roomDimensions(plan, room.id).flatMap((side) =>
      drawSide(side, hasRoomOutside(room, outline, side, scale), projection),
    ),
    ...partitions.flatMap((side) => drawSide(side, true, projection)),
  ]
  const building = drawBuilding(alone, projection)
  const sizeLines = sizes.flatMap(({ lines }) => lines)
  const drawing: SheetShape[] = [
    ...building,
    ...drawOpenings(plan, openings, projection),
    ...drawItems(alone.items, projection),
    ...sizeLines,
    // Over every line: in a niche the lines of two sides cross.
    ...placeNumbers(
      sizes.flatMap(({ numbers: written }) => written),
      {
        solid: [
          ...solidOutlines(building),
          ...[...letters, ...numbers].map(markOutline),
        ],
        lines: sizeLines,
        floor: room.points.map(projection.toPaper),
      },
      measure,
    ),
    ...letters.flatMap((at, index) => drawMark(letterOf(index), at, 'opening')),
    ...numbers.flatMap((at, index) => drawMark(String(index + 1), at, 'item')),
  ]

  const lists: List[] = [
    {
      heading: m.plan_pdf_furniture(),
      rows: alone.items.map((item, index) => ({
        mark: String(index + 1),
        look: 'item',
        title: itemName(item),
        details: itemDetails(item, plan.products),
      })),
    },
    {
      heading: m.plan_pdf_openings(),
      rows: openings.map((opening, index) => ({
        mark: letterOf(index),
        look: 'opening',
        title: openingName(opening),
        details: [openingSize(opening)],
      })),
    },
  ]
  const more = listLayout()
  const [beside, ...rest] = flowLists(
    lists,
    layout.columns,
    more.columns,
    measure,
  )
  return [
    {
      width: layout.width,
      height: layout.height,
      scale,
      title: name,
      facts: [
        roomArea(room),
        ...(isOutdoorKind(room.kind)
          ? []
          : [
              m.plan_pdf_ceiling({
                height: cm(room.ceilingHeight ?? plan.ceilingHeight),
              }),
            ]),
        m.plan_pdf_scale({ scale }),
      ].join(' · '),
      shapes: [...drawing, ...beside],
    },
    ...rest.map((shapes) => ({
      width: more.width,
      height: more.height,
      scale: null,
      title: m.plan_pdf_continued({ room: name }),
      facts: roomArea(room),
      shapes,
    })),
  ]
}
