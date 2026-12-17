// A flat for tests and samples of the PDF: a living room with a kitchen in the shape of an L, a
// bedroom, a bathroom, a hall and a balcony, with furniture, doors and windows.
import {
  createEmptyPlan,
  createItem,
  createOpening,
  createPolygonRoom,
  createRectRoom,
  createWall,
  openingHostLine,
} from '#/domain'
import type { Opening, PlanDocument, Room } from '#/domain'

type Side = 'top' | 'right' | 'bottom' | 'left'

/** The edge of a rectangular room (drawn clockwise from its top left corner). */
const SIDES: Record<Side, number> = { top: 0, right: 1, bottom: 2, left: 3 }

export function sampleFlat(): PlanDocument {
  const living = createPolygonRoom({
    name: 'Obývací pokoj s kuchyní',
    points: [
      { x: 0, y: 0 },
      { x: 5200, y: 0 },
      { x: 5200, y: 4300 },
      { x: 2600, y: 4300 },
      { x: 2600, y: 5400 },
      { x: 0, y: 5400 },
    ],
  })
  const rect = (
    name: string,
    x: number,
    y: number,
    width: number,
    depth: number,
  ) => createRectRoom({ x, y, width, depth, name })
  const bedroom = rect('Ložnice', 5350, 0, 3400, 4300)
  const bathroom = rect('Koupelna', 5350, 4450, 3400, 1900)
  const hall = rect('Předsíň', 2750, 4450, 2450, 1900)
  const balcony: Room = {
    ...rect('Balkon', 0, -1350, 4000, 1200),
    kind: 'balcony',
  }
  balcony.points = balcony.points.map((point, index) =>
    index === 2
      ? { ...point, boundary: 'none' }
      : { ...point, boundary: 'railing' },
  )
  const partition = createWall({
    a: { x: 7400, y: 4450 },
    b: { x: 7400, y: 5400 },
    thickness: 100,
  })
  let plan: PlanDocument = {
    ...createEmptyPlan(),
    rooms: [living, bedroom, bathroom, hall, balcony],
    walls: [partition],
    ceilingHeight: 2650,
  }
  const cut = (
    type: Opening['type'],
    room: Room,
    edge: number,
    offset: number,
    change: Partial<Opening> = {},
  ) => {
    const host = {
      kind: 'roomEdge' as const,
      roomId: room.id,
      pointId: room.points[edge].id,
    }
    const line = openingHostLine(plan, host)
    if (!line) throw new Error('no host')
    const opening = {
      ...createOpening(type, host, offset, line),
      ...change,
    } as Opening
    plan = { ...plan, openings: [...plan.openings, opening] }
  }
  cut('window', living, 0, 900, { width: 2400, height: 2300, sillHeight: 0 })
  cut('window', living, 5, 2600, { width: 1500 })
  cut('window', bedroom, SIDES.top, 800, { width: 1800, height: 1500 })
  cut('door', bedroom, SIDES.left, 200)
  cut('door', hall, SIDES.right, 900, { width: 700 })
  cut('door', hall, SIDES.bottom, 750, { width: 900, height: 2100 })
  cut('passage', hall, SIDES.left, 1000, { width: 800 })
  const item = (
    kind: string,
    name: string,
    x: number,
    y: number,
    size: [number, number, number],
    rotation = 0,
  ) =>
    createItem({
      kind,
      name,
      x,
      y,
      width: size[0],
      depth: size[1],
      height: size[2],
      rotation,
      color: '#b8c4d0',
    })
  const sofa = item('sofa', 'Pohovka', 3900, 3800, [2300, 950, 850], 180)
  return {
    ...plan,
    items: [
      item('rug', 'Koberec', 3800, 2600, [2400, 1600, 10]),
      { ...sofa, productId: 'p1' },
      item('coffee_table', 'Konferenční stolek', 3800, 2500, [1100, 600, 420]),
      item('tv_stand', 'TV stolek', 4300, 250, [1600, 420, 500]),
      item('table', 'Jídelní stůl', 1200, 2500, [1600, 900, 750], 90),
      item('chair', 'Židle', 450, 2500, [450, 500, 900], 90),
      item('chair', 'Židle', 1950, 2500, [450, 500, 900], 270),
      item('kitchen', 'Kuchyňská linka', 1300, 5090, [2600, 620, 900], 180),
      item(
        'bed_double',
        'Manželská postel',
        7050,
        2900,
        [1800, 2100, 500],
        180,
      ),
      item('wardrobe', 'Šatní skříň', 8420, 900, [1500, 620, 2200], 90),
      item('bathtub', 'Vana', 8300, 5400, [1700, 750, 580], 90),
      item('washbasin', 'Umyvadlo', 6400, 4700, [600, 450, 850]),
      item('shoe_cabinet', 'Botník', 3300, 4600, [900, 300, 1100]),
    ],
    products: [
      {
        id: 'p1',
        name: 'Rozkládací pohovka Nordic, světle šedá',
        store: 'bonami.cz',
        price: 1_899_000,
        currency: 'CZK',
      },
    ],
  }
}
