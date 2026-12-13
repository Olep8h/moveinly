// What is written on the plan on a phone (owner's review, 2026-12-13): room names and areas, the
// lengths of the selected room alone, and furniture names. No label lies over another or past the
// edge of the canvas: they are placed one by one, the most needed first, and one with no free
// place is left out. Pure: the canvas only draws the answer.
import {
  boundingBox,
  footprintParts,
  formatArea,
  formatLength,
  itemPolygon,
  mmToPx,
  polygonArea,
  polygonCentroid,
  polygonContainsPoint,
} from '#/domain'
import {
  captionCoversItem,
  captionCoversObstacle,
  captionObstacles,
  itemsInDrawOrder,
  roomCaptionPoint,
  roomEdgeLabels,
} from '../canvas/roomView'
import type { Item, PlanDocument, Point, Room, Viewport } from '#/domain'
import type { CaptionObstacle } from '../canvas/roomView'
import type { Box } from './keepClear'

export interface LabelLine {
  text: string
  /** A room's name is darker and heavier than its area or a length; a piece's is darker. */
  tone: 'name' | 'detail' | 'piece'
}

/** One label: its lines, one under the other, in a box around (x, y), in canvas pixels. */
export interface PlanLabel {
  id: string
  x: number
  y: number
  width: number
  height: number
  lines: LabelLine[]
  /** Drawn on a pale ground, because it lies over something. */
  hasBacking: boolean
}

/** The height of a line, and the space beside the text (canvas pixels). */
export const LABEL_LINE_PX = 16
const PADDING_PX = 2
/** Nothing is written closer to the canvas's edge than this. */
const EDGE_PX = 2
/** A side shorter than this on screen gets no length. */
const MIN_EDGE_PX = 16

export interface PlanLabelsInput {
  plan: PlanDocument
  viewport: Viewport
  canvas: { width: number; height: number }
  selection: { kind: string; id: string } | null
  /** What is written over the canvas already (the selected piece's distances to the walls). */
  reserved: ReadonlyArray<Box>
  /** How wide a text is, in pixels. */
  measure: (text: string, isBold: boolean) => number
  locale: string
}

export function planLabels(input: PlanLabelsInput): PlanLabel[] {
  const { plan, canvas, selection } = input
  const placed: PlanLabel[] = []
  const taken: Box[] = [...input.reserved]
  /** Takes the first of the places that is free. */
  const place = (candidates: PlanLabel[]) => {
    const free = candidates.find((label) => {
      const box = boxOf(label)
      return (
        isWithin(box, canvas) && !taken.some((other) => overlap(box, other))
      )
    })
    if (!free) return
    placed.push(free)
    taken.push(boxOf(free))
  }

  const selectedFirst = <T extends { id: string }>(things: ReadonlyArray<T>) =>
    [...things].sort(
      (a, b) => Number(b.id === selection?.id) - Number(a.id === selection?.id),
    )
  const selectedRoom =
    selection?.kind === 'room'
      ? plan.rooms.find((room) => room.id === selection.id)
      : undefined

  if (selectedRoom)
    for (const candidates of lengthLabels(selectedRoom, input))
      place(candidates)
  const obstacles = captionObstacles(plan.items)
  for (const room of selectedFirst(plan.rooms))
    place(captionLabels(room, obstacles, input))
  const drawn = itemsInDrawOrder(plan.items)
  for (const item of selectedFirst([...drawn].reverse()))
    place(itemLabels(item, drawn.slice(drawn.indexOf(item) + 1), input))
  return placed
}

/** The lengths of a room's sides, longest first; each outside its wall, or else inside the room. */
function lengthLabels(room: Room, input: PlanLabelsInput): PlanLabel[][] {
  return roomEdgeLabels(room, input.plan.wallThickness, input.viewport)
    .filter((edge) => edge.lengthPx >= MIN_EDGE_PX)
    .sort((a, b) => b.lengthPx - a.lengthPx)
    .map((edge) => {
      const text = formatLength(edge.lengthMm, {
        unit: 'cm',
        locale: input.locale,
        withUnit: true,
      })
      const lines = [{ text, tone: 'detail' as const }]
      // Beside a wall it may lie over a neighbour's furniture or lines: always on a ground.
      return [edge, edge.inside].map((at) =>
        labelAt(`length-${edge.pointId}`, at, lines, true, input),
      )
    })
}

/**
 * A room's name and area, or its name alone where both do not fit, in the free place of the room
 * nearest its middle; none when not even the name fits inside its walls.
 */
function captionLabels(
  room: Room,
  obstacles: ReadonlyArray<CaptionObstacle>,
  input: PlanLabelsInput,
): PlanLabel[] {
  const name = { text: room.name, tone: 'name' as const }
  const area = {
    text: formatArea(polygonArea(room.points), input.locale),
    tone: 'detail' as const,
  }
  const choices = room.name === '' ? [[area]] : [[name, area], [name]]
  const { scale } = input.viewport
  return choices.flatMap((lines) => {
    const label = labelAt(
      `room-${room.id}`,
      { x: 0, y: 0 },
      lines,
      false,
      input,
    )
    // In whole centimetres, as on a computer: the place does not jump with every step of a zoom.
    const size = {
      width: Math.ceil(label.width / scale / 10) * 10,
      depth: Math.ceil(label.height / scale / 10) * 10,
    }
    const at = roomCaptionPoint(room, [], size, obstacles)
    if (!isInsideRoom(room, at, size)) return []
    return [
      {
        ...label,
        ...mmToPx(at, input.viewport),
        hasBacking: captionCoversObstacle(at, size, obstacles),
      },
    ]
  })
}

/**
 * A piece's name, whole; where it does not fit, the part before its comma ("Sofa, 3-seater");
 * never cut short. None when a piece standing higher (`above`) covers the place.
 */
function itemLabels(
  item: Item,
  above: ReadonlyArray<Item>,
  input: PlanLabelsInput,
): PlanLabel[] {
  const box = boundingBox(itemPolygon(item))
  if (item.name === '' || !box) return []
  const { scale } = input.viewport
  // A corner piece is named on its back part, not on the cut.
  const at =
    item.shape.kind === 'l' ? polygonCentroid(footprintParts(item)[0]) : item
  return [...new Set([item.name, item.name.split(',')[0].trim()])].flatMap(
    (text) => {
      const label = labelAt(
        `item-${item.id}`,
        mmToPx(at, input.viewport),
        [{ text, tone: 'piece' }],
        false,
        input,
      )
      const isFitting =
        label.width <= (box.maxX - box.minX) * scale &&
        label.height <= (box.maxY - box.minY) * scale
      const size = { width: label.width / scale, depth: label.height / scale }
      return isFitting && !captionCoversItem(at, size, above) ? [label] : []
    },
  )
}

function labelAt(
  id: string,
  at: Point,
  lines: LabelLine[],
  hasBacking: boolean,
  { measure }: Pick<PlanLabelsInput, 'measure'>,
): PlanLabel {
  const widest = Math.max(
    ...lines.map((line) => measure(line.text, line.tone === 'name')),
  )
  return {
    id,
    x: at.x,
    y: at.y,
    width: Math.ceil(widest) + PADDING_PX * 2,
    height: lines.length * LABEL_LINE_PX,
    lines,
    hasBacking,
  }
}

const boxOf = (label: PlanLabel): Box => ({
  x: label.x - label.width / 2,
  y: label.y - label.height / 2,
  width: label.width,
  height: label.height,
})

const isWithin = (box: Box, canvas: { width: number; height: number }) =>
  box.x >= EDGE_PX &&
  box.y >= EDGE_PX &&
  box.x + box.width <= canvas.width - EDGE_PX &&
  box.y + box.height <= canvas.height - EDGE_PX

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height

const isInsideRoom = (
  room: Room,
  at: Point,
  size: { width: number; depth: number },
) =>
  [-0.5, 0.5].every((across) =>
    [-0.5, 0.5].every((down) =>
      polygonContainsPoint(room.points, {
        x: at.x + size.width * across,
        y: at.y + size.depth * down,
      }),
    ),
  )
