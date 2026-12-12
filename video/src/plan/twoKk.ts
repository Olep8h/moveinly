// The flat every video shows: a believable Brno new-build 2+kk (51 m² and a 6.6 m² loggia).
// A real plan document, written out with fixed ids so every render draws the same thing, and taken
// in through `parsePlan` like any stored or imported plan.
import { parsePlan } from '#/domain'
import type { PlanDocument } from '#/domain'

/** Exterior walls of a new-build are thicker than the partitions (the plan's default, 150 mm). */
const OUTER = 300

type Side = 'top' | 'right' | 'bottom' | 'left'

interface RectRoom {
  id: string
  name: string
  kind: 'room' | 'loggia'
  x: number
  y: number
  width: number
  depth: number
  /** Edge settings by side; a side not named is a 150 mm wall. */
  edges?: Partial<
    Record<Side, { wallThickness?: number; boundary?: 'railing' | 'none' }>
  >
}

const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

/** The id of the point an edge starts at: an opening names its edge by it. */
export function edgeId(roomId: string, side: Side): string {
  return `${roomId}-${side}`
}

/** A rectangular room, its points clockwise on screen from the top-left corner. */
function rectRoom(room: RectRoom) {
  const { x, y, width, depth } = room
  const corners = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + depth },
    { x, y: y + depth },
  ]
  return {
    id: room.id,
    name: room.name,
    kind: room.kind,
    points: corners.map((corner, index) => ({
      id: edgeId(room.id, SIDES[index]),
      ...corner,
      ...room.edges?.[SIDES[index]],
    })),
  }
}

/** The rooms' ids, in the order they are drawn and named. */
export const ROOM_IDS = {
  living: 'living',
  bedroom: 'bedroom',
  hall: 'hall',
  bathroom: 'bathroom',
  loggia: 'loggia',
} as const

export type RoomId = (typeof ROOM_IDS)[keyof typeof ROOM_IDS]

const ROOMS: RectRoom[] = [
  {
    id: ROOM_IDS.living,
    name: 'living',
    kind: 'room',
    x: 0,
    y: 0,
    width: 4400,
    depth: 6200,
    edges: {
      top: { wallThickness: OUTER },
      left: { wallThickness: OUTER },
      bottom: { wallThickness: OUTER },
    },
  },
  {
    id: ROOM_IDS.bedroom,
    name: 'bedroom',
    kind: 'room',
    x: 4550,
    y: 0,
    width: 3300,
    depth: 3900,
    edges: { top: { wallThickness: OUTER }, right: { wallThickness: OUTER } },
  },
  {
    id: ROOM_IDS.hall,
    name: 'hall',
    kind: 'room',
    x: 4550,
    y: 4050,
    width: 1400,
    depth: 3550,
    edges: { bottom: { wallThickness: OUTER } },
  },
  {
    id: ROOM_IDS.bathroom,
    name: 'bathroom',
    kind: 'room',
    x: 6100,
    y: 4050,
    width: 1750,
    depth: 3550,
    edges: {
      right: { wallThickness: OUTER },
      bottom: { wallThickness: OUTER },
    },
  },
  {
    id: ROOM_IDS.loggia,
    name: 'loggia',
    kind: 'loggia',
    x: 0,
    y: -1800,
    width: 4400,
    depth: 1500,
    edges: {
      top: { boundary: 'railing' },
      right: { wallThickness: OUTER },
      // Against the living room's outer wall.
      bottom: { boundary: 'none' },
      left: { wallThickness: OUTER },
    },
  },
]

const host = (roomId: string, side: Side) => ({
  kind: 'roomEdge' as const,
  roomId,
  pointId: edgeId(roomId, side),
})

/** The door between the hall and the living room: the one a too big sofa blocks. */
export const LIVING_DOOR_ID = 'door-living'

const OPENINGS = [
  // The flat's entrance, from the building's corridor into the hall.
  {
    id: 'door-entrance',
    type: 'door',
    host: host(ROOM_IDS.hall, 'bottom'),
    offset: 250,
    width: 900,
    height: 2000,
    sillHeight: 0,
    hinge: 'start',
    swing: 'right',
    operation: 'swing',
  },
  // Measured along the hall's left wall, upwards: 4300 to 5100 mm from the top, opening into the living room.
  {
    id: LIVING_DOOR_ID,
    type: 'door',
    host: host(ROOM_IDS.hall, 'left'),
    offset: 2500,
    width: 800,
    height: 2000,
    sillHeight: 0,
    hinge: 'end',
    swing: 'left',
    operation: 'swing',
  },
  {
    id: 'door-bedroom',
    type: 'door',
    host: host(ROOM_IDS.bedroom, 'bottom'),
    offset: 2350,
    width: 800,
    height: 2000,
    sillHeight: 0,
    hinge: 'end',
    swing: 'right',
    operation: 'swing',
  },
  {
    id: 'door-bathroom',
    type: 'door',
    host: host(ROOM_IDS.bathroom, 'left'),
    offset: 1300,
    width: 700,
    height: 2000,
    sillHeight: 0,
    hinge: 'end',
    swing: 'right',
    operation: 'swing',
  },
  // To the loggia: a door-height window to the floor, and a wide window beside it.
  {
    id: 'window-loggia-door',
    type: 'window',
    host: host(ROOM_IDS.living, 'top'),
    offset: 500,
    width: 900,
    height: 2200,
    sillHeight: 0,
  },
  {
    id: 'window-living',
    type: 'window',
    host: host(ROOM_IDS.living, 'top'),
    offset: 1700,
    width: 2200,
    height: 1600,
    sillHeight: 600,
  },
  {
    id: 'window-bedroom',
    type: 'window',
    host: host(ROOM_IDS.bedroom, 'top'),
    offset: 1000,
    width: 1500,
    height: 1500,
    sillHeight: 850,
  },
]

/** Light tints of the app's item palette (`src/features/editor/items/palette.ts`). */
const COLOR = {
  blue: '#cfe6fa',
  coral: '#fbc1b8',
  brown: '#e0cdbf',
  yellow: '#ffe0a0',
  grey: '#e5e3e0',
  violet: '#d3d4e8',
  white: '#ffffff',
} as const

interface Piece {
  id: string
  kind: string
  name: string
  x: number
  y: number
  width: number
  depth: number
  height: number
  rotation?: number
  color: string
  clearanceUnder?: number
  shape?: { kind: 'rect' } | { kind: 'ellipse' }
}

/** The sofa as it ends up: 220 cm, clear of the door. */
export const SOFA_ID = 'sofa'
/** How wide the first, too big sofa is (mm): its end reaches into the door's swing. */
export const BIG_SOFA_WIDTH = 3000

/**
 * The furniture, in the order it lands. A sofa against the living room's right wall faces left
 * (90°), one against its left wall faces right (270°); kitchen units face up (180°).
 */
const PIECES: Piece[] = [
  // Living room.
  {
    id: SOFA_ID,
    kind: 'sofa',
    name: 'sofa',
    x: 3925,
    y: 2900,
    width: 2200,
    depth: 950,
    height: 820,
    rotation: 90,
    color: COLOR.blue,
  },
  {
    id: 'coffee-table',
    kind: 'coffee_table',
    name: 'coffee_table',
    x: 2550,
    y: 2900,
    width: 1000,
    depth: 600,
    height: 420,
    rotation: 90,
    color: COLOR.brown,
    clearanceUnder: 300,
  },
  {
    id: 'tv-stand',
    kind: 'tv_stand',
    name: 'tv_stand',
    x: 225,
    y: 2900,
    width: 1600,
    depth: 450,
    height: 500,
    rotation: 270,
    color: COLOR.grey,
  },
  {
    id: 'dining-table',
    kind: 'table',
    name: 'table',
    x: 1900,
    y: 4650,
    width: 1400,
    depth: 800,
    height: 750,
    color: COLOR.brown,
    clearanceUnder: 700,
  },
  ...[1500, 2300].flatMap((x, index) => [
    {
      id: `chair-top-${index}`,
      kind: 'chair',
      name: 'chair',
      x,
      y: 4000,
      width: 450,
      depth: 500,
      height: 880,
      color: COLOR.yellow,
    },
    {
      id: `chair-bottom-${index}`,
      kind: 'chair',
      name: 'chair',
      x,
      y: 5300,
      width: 450,
      depth: 500,
      height: 880,
      rotation: 180,
      color: COLOR.yellow,
    },
  ]),
  // The kitchen corner, along the living room's back wall.
  {
    id: 'fridge',
    kind: 'fridge',
    name: 'fridge',
    x: 300,
    y: 5875,
    width: 600,
    depth: 650,
    height: 2000,
    rotation: 180,
    color: COLOR.white,
  },
  {
    id: 'kitchen-base',
    kind: 'kitchen_base_60',
    name: 'kitchen_base',
    x: 900,
    y: 5900,
    width: 600,
    depth: 600,
    height: 900,
    rotation: 180,
    color: COLOR.white,
  },
  {
    id: 'kitchen-sink',
    kind: 'kitchen_sink',
    name: 'kitchen_sink',
    x: 1600,
    y: 5900,
    width: 800,
    depth: 600,
    height: 900,
    rotation: 180,
    color: COLOR.white,
  },
  {
    id: 'kitchen-hob',
    kind: 'kitchen_hob',
    name: 'kitchen_hob',
    x: 2300,
    y: 5900,
    width: 600,
    depth: 600,
    height: 900,
    rotation: 180,
    color: COLOR.white,
  },
  {
    id: 'kitchen-base-2',
    kind: 'kitchen_base_60',
    name: 'kitchen_base',
    x: 2900,
    y: 5900,
    width: 600,
    depth: 600,
    height: 900,
    rotation: 180,
    color: COLOR.white,
  },
  // Bedroom.
  {
    id: 'bed',
    kind: 'bed',
    name: 'bed',
    x: 6850,
    y: 2000,
    width: 1600,
    depth: 2000,
    height: 500,
    rotation: 90,
    color: COLOR.violet,
  },
  ...[950, 3050].map((y, index) => ({
    id: `nightstand-${index}`,
    kind: 'nightstand',
    name: 'nightstand',
    x: 7650,
    y,
    width: 450,
    depth: 400,
    height: 500,
    rotation: 90,
    color: COLOR.brown,
  })),
  {
    id: 'wardrobe',
    kind: 'wardrobe',
    name: 'wardrobe',
    x: 4850,
    y: 1700,
    width: 2000,
    depth: 600,
    height: 2200,
    rotation: 270,
    color: COLOR.grey,
  },
  // Hall.
  {
    id: 'hall-wardrobe',
    kind: 'hall_wardrobe',
    name: 'hall_wardrobe',
    x: 4850,
    y: 6150,
    width: 1000,
    depth: 600,
    height: 2200,
    rotation: 270,
    color: COLOR.grey,
  },
  // Bathroom.
  {
    id: 'bathtub',
    kind: 'bathtub',
    name: 'bathtub',
    x: 6975,
    y: 7225,
    width: 1700,
    depth: 750,
    height: 560,
    rotation: 180,
    color: COLOR.white,
  },
  {
    id: 'toilet',
    kind: 'toilet',
    name: 'toilet',
    x: 7525,
    y: 5750,
    width: 400,
    depth: 650,
    height: 800,
    rotation: 90,
    color: COLOR.white,
  },
  {
    id: 'washbasin',
    kind: 'washbasin',
    name: 'washbasin',
    x: 7300,
    y: 4275,
    width: 600,
    depth: 450,
    height: 850,
    color: COLOR.white,
  },
  {
    id: 'washing-machine',
    kind: 'washing_machine',
    name: 'washing_machine',
    x: 7550,
    y: 6450,
    width: 600,
    depth: 600,
    height: 850,
    rotation: 90,
    color: COLOR.white,
  },
]

function itemOf(piece: Piece) {
  return {
    id: piece.id,
    name: piece.name,
    kind: piece.kind,
    x: piece.x,
    y: piece.y,
    rotation: piece.rotation ?? 0,
    width: piece.width,
    depth: piece.depth,
    height: piece.height,
    elevation: 0,
    color: piece.color,
    shape: piece.shape ?? { kind: 'rect' },
    ...(piece.clearanceUnder ? { clearanceUnder: piece.clearanceUnder } : {}),
  }
}

/** The flat, furnished. Names of rooms and items are keys of the messages files, not shown text. */
export function twoKk(): PlanDocument {
  return parsePlan({
    schemaVersion: 8,
    units: 'mm',
    ceilingHeight: 2700,
    wallThickness: 150,
    rooms: ROOMS.map(rectRoom),
    walls: [],
    structures: [],
    openings: OPENINGS,
    items: PIECES.map(itemOf),
    products: [],
  })
}

/** The same flat with the first, too big sofa in place of the one that fits. */
export function withBigSofa(plan: PlanDocument): PlanDocument {
  return withSofaWidth(plan, BIG_SOFA_WIDTH)
}

/**
 * The flat with the sofa `width` long, its end against the same corner (the window side), so a
 * longer one reaches further towards the door.
 */
export function withSofaWidth(plan: PlanDocument, width: number): PlanDocument {
  const sofa = plan.items.find((item) => item.id === SOFA_ID)
  if (!sofa) return plan
  const top = sofa.y - sofa.width / 2
  return {
    ...plan,
    items: plan.items.map((item) =>
      item.id === SOFA_ID
        ? { ...item, width, y: Math.round(top + width / 2) }
        : item,
    ),
  }
}
