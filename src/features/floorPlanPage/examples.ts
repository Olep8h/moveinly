// The two flats of the page `/cs/pudorys-bytu-online`, in millimetres like every plan here. The
// drawings and the tables both come from these numbers, so they cannot disagree. The widths of the
// 3+1 follow the panel system T06B (load-bearing walls every 3.6 m, 14 cm thick; panelaky.info,
// read 2026-12-17); everything else is ours, and the page says so. Pure.

export interface ExampleRoom {
  name: string
  /** A shorter name on the drawing, where the whole one does not fit. */
  label?: string
  x: number
  y: number
  width: number
  depth: number
  /** Moves the name on the drawing clear of a door, downwards. */
  labelShift?: number
}

export interface ExampleDoor {
  x: number
  y: number
  length: number
  /** Of the wall it is in. */
  thickness: number
  /** In a wall that runs up and down the sheet. */
  isUpright: boolean
  hinge: 'start' | 'end'
  /** The side it opens to: left or above (`before`), right or below (`after`). */
  into: 'before' | 'after'
}

export interface ExampleFlat {
  /** Inside the outer walls. */
  width: number
  depth: number
  rooms: ReadonlyArray<ExampleRoom>
  doors: ReadonlyArray<ExampleDoor>
  windows: ReadonlyArray<{ x: number; y: number; width: number }>
  /** The kitchen units of a kitchen corner. */
  kitchen?: { x: number; y: number; width: number; depth: number }
  /** The widths measured along the top, from and to. */
  measured: ReadonlyArray<readonly [number, number]>
}

export const OUTER_WALL = 300

export const TWO_ROOM_FLAT: ExampleFlat = {
  width: 8000,
  depth: 6250,
  rooms: [
    {
      name: 'Obývací pokoj s kuchyní',
      label: 'Obývací pokoj',
      x: 0,
      y: 0,
      width: 4600,
      depth: 6250,
    },
    { name: 'Ložnice', x: 4700, y: 0, width: 3300, depth: 3800 },
    {
      name: 'Předsíň',
      x: 4700,
      y: 3900,
      width: 1600,
      depth: 2350,
      labelShift: -450,
    },
    {
      name: 'Koupelna',
      x: 6400,
      y: 3900,
      width: 1600,
      depth: 2350,
      labelShift: 600,
    },
  ],
  doors: [
    door(5000, 6250, 900, OUTER_WALL, 'flat', 'start', 'before'),
    door(4600, 4800, 800, 100, 'upright', 'start', 'before'),
    door(5050, 3800, 800, 100, 'flat', 'start', 'before'),
    door(6300, 4500, 700, 100, 'upright', 'start', 'after'),
  ],
  windows: [
    { x: 1100, y: -OUTER_WALL, width: 2400 },
    { x: 5600, y: -OUTER_WALL, width: 1500 },
  ],
  kitchen: { x: 0, y: 3850, width: 600, depth: 1800 },
  measured: [
    [0, 4600],
    [4700, 8000],
  ],
}

export const PANEL_FLAT: ExampleFlat = {
  width: 7060,
  depth: 10_400,
  rooms: [
    { name: 'Obývací pokoj', x: 3600, y: 0, width: 3460, depth: 5600 },
    { name: 'Pokoj', x: 0, y: 0, width: 3460, depth: 3820 },
    { name: 'Ložnice', x: 3600, y: 5680, width: 3460, depth: 4720 },
    { name: 'Kuchyně', x: 0, y: 8000, width: 3460, depth: 2400 },
    { name: 'Předsíň', x: 0, y: 3900, width: 3460, depth: 1300 },
    { name: 'Chodba', x: 2160, y: 5200, width: 1300, depth: 2720 },
    {
      name: 'Koupelna',
      x: 0,
      y: 6260,
      width: 2080,
      depth: 1660,
      labelShift: -150,
    },
    { name: 'WC', x: 0, y: 5280, width: 2080, depth: 900 },
  ],
  doors: [
    door(-OUTER_WALL, 4100, 900, OUTER_WALL, 'upright', 'end', 'after'),
    door(2300, 3820, 800, 80, 'flat', 'start', 'before'),
    door(3460, 4150, 800, 140, 'upright', 'end', 'after'),
    door(3460, 6000, 800, 140, 'upright', 'start', 'after'),
    door(2080, 5430, 600, 80, 'upright', 'start', 'before'),
    door(2080, 7060, 700, 80, 'upright', 'end', 'before'),
    door(2410, 7920, 800, 80, 'flat', 'start', 'after'),
  ],
  windows: [
    { x: 730, y: -OUTER_WALL, width: 2000 },
    { x: 4330, y: -OUTER_WALL, width: 2000 },
    { x: 930, y: 10_400, width: 1600 },
    { x: 4330, y: 10_400, width: 2000 },
  ],
  measured: [
    [0, 3460],
    [3600, 7060],
  ],
}

function door(
  x: number,
  y: number,
  length: number,
  thickness: number,
  wall: 'flat' | 'upright',
  hinge: ExampleDoor['hinge'],
  into: ExampleDoor['into'],
): ExampleDoor {
  return { x, y, length, thickness, isUpright: wall === 'upright', hinge, into }
}

/** The door's leaf and the quarter of a circle it makes, as an SVG path. */
export function doorSwing(one: ExampleDoor): string {
  const { length, thickness, isUpright, hinge, into } = one
  const along = hinge === 'start' ? 0 : length
  const across = into === 'before' ? 0 : thickness
  const away = into === 'before' ? -length : length
  /** A point of the wall's own directions on the sheet. */
  const at = (u: number, v: number): [number, number] =>
    isUpright ? [one.x + v, one.y + u] : [one.x + u, one.y + v]
  const pin = at(along, across)
  const leaf = at(along, across + away)
  const end = at(length - along, across)
  const turn =
    (leaf[0] - pin[0]) * (end[1] - pin[1]) -
    (leaf[1] - pin[1]) * (end[0] - pin[0])
  return `M${pin.join(' ')}L${leaf.join(' ')}A${length} ${length} 0 0 ${turn > 0 ? 1 : 0} ${end.join(' ')}`
}

/** Square metres to two places, as a row of the table shows them. */
export const roomArea = (room: ExampleRoom): number =>
  Math.round((room.width * room.depth) / 10_000) / 100

export const roomsTotal = (flat: ExampleFlat): number =>
  Math.round(
    flat.rooms.reduce((sum, room) => sum + room.width * room.depth, 0) / 10_000,
  ) / 100

/**
 * The flat's floor area as a contract states it: everything inside the outer walls, the inner
 * walls included, to one decimal place (366/2013, § 3).
 */
export const contractArea = (flat: ExampleFlat): number =>
  Math.round((flat.width * flat.depth) / 100_000) / 10

export const czechNumber = (value: number, digits: number): string =>
  value.toFixed(digits).replace('.', ',')
