import { describe, expect, it } from 'vitest'
import { MAX_COORDINATE, MAX_ENTITIES, MAX_LENGTH, planSchema } from './schema'
import type { PlanDocument } from './schema'

function fullPlan(): PlanDocument {
  return {
    schemaVersion: 5,
    units: 'mm',
    ceilingHeight: 2600,
    wallThickness: 150,
    underlay: {
      imageId: 'img-1',
      x: -200,
      y: 0,
      mmPerPixel: 12.5,
      opacity: 0.5,
      locked: true,
    },
    rooms: [
      {
        id: 'room-1',
        name: 'Living room',
        kind: 'room',
        ceilingHeight: 2800,
        points: [
          { id: 'p1', x: 0, y: 0, wallThickness: 300 },
          { id: 'p2', x: 4000, y: 0 },
          { id: 'p3', x: 4000, y: 3000 },
          { id: 'p4', x: 0, y: 3000 },
        ],
      },
    ],
    walls: [
      {
        id: 'wall-1',
        a: { x: 2000, y: 0 },
        b: { x: 2000, y: 1500 },
        thickness: 100,
      },
    ],
    openings: [
      {
        id: 'door-1',
        host: { kind: 'roomEdge', roomId: 'room-1', pointId: 'p2' },
        type: 'door',
        offset: 500,
        width: 800,
        height: 2000,
        sillHeight: 0,
        hinge: 'start',
        swing: 'left',
        operation: 'swing',
      },
      {
        id: 'window-1',
        host: { kind: 'wall', wallId: 'wall-1' },
        type: 'window',
        offset: 0,
        width: 1200,
        height: 1400,
        sillHeight: 900,
      },
    ],
    items: [
      {
        id: 'item-1',
        name: 'Sofa',
        kind: 'sofa',
        x: 1000,
        y: 1000,
        rotation: 90,
        width: 2200,
        depth: 950,
        height: 800,
        elevation: 0,
        color: '#a1B2c3',
        shape: { kind: 'rect' },
      },
    ],
    structures: [
      {
        id: 'column-1',
        kind: 'column',
        shape: { kind: 'ellipse' },
        x: 3000,
        y: 2000,
        rotation: 0,
        width: 400,
        depth: 400,
      },
    ],
    products: [
      {
        id: 'product-1',
        name: 'Sofa',
        url: 'https://shop.example/sofa',
        price: 1299900,
        currency: 'CZK',
      },
    ],
  }
}

/** Applies a change to a deep copy of the valid fixture. */
function changed(change: (plan: PlanDocument) => void): unknown {
  const plan = fullPlan()
  change(plan)
  return plan
}

function issuePaths(input: unknown): string[] {
  const result = planSchema.safeParse(input)
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('planSchema', () => {
  it('accepts a full document and returns it unchanged', () => {
    expect(planSchema.parse(fullPlan())).toEqual(fullPlan())
  })

  it('accepts a minimal document', () => {
    const minimal = {
      schemaVersion: 5,
      units: 'mm',
      ceilingHeight: 2600,
      wallThickness: 150,
      rooms: [],
      walls: [],
      structures: [],
      openings: [],
      items: [],
      products: [],
    }
    expect(planSchema.parse(minimal)).toEqual(minimal)
  })

  it.each<[string, (plan: PlanDocument) => void, string]>([
    [
      'a float coordinate',
      (p) => (p.rooms[0].points[0].x = 10.5),
      'rooms.0.points.0.x',
    ],
    [
      'a room with 2 points',
      (p) => (p.rooms[0].points.length = 2),
      'rooms.0.points',
    ],
    ['a zero ceiling height', (p) => (p.ceilingHeight = 0), 'ceilingHeight'],
    ['a zero wall thickness', (p) => (p.wallThickness = 0), 'wallThickness'],
    [
      'a zero edge thickness',
      (p) => (p.rooms[0].points[0].wallThickness = 0),
      'rooms.0.points.0.wallThickness',
    ],
    [
      'an opacity above 1',
      (p) => (p.underlay!.opacity = 1.5),
      'underlay.opacity',
    ],
    [
      'a zero underlay scale',
      (p) => (p.underlay!.mmPerPixel = 0),
      'underlay.mmPerPixel',
    ],
    [
      'a rotation of 360',
      (p) => (p.items[0].rotation = 360),
      'items.0.rotation',
    ],
    [
      'a negative rotation',
      (p) => (p.items[0].rotation = -90),
      'items.0.rotation',
    ],
    [
      'a non-finite rotation',
      (p) => (p.items[0].rotation = Infinity),
      'items.0.rotation',
    ],
    ['a named colour', (p) => (p.items[0].color = 'red'), 'items.0.color'],
    ['a zero item width', (p) => (p.items[0].width = 0), 'items.0.width'],
    [
      'a negative elevation',
      (p) => (p.items[0].elevation = -1),
      'items.0.elevation',
    ],
    ['an empty item kind', (p) => (p.items[0].kind = ''), 'items.0.kind'],
    ['an empty id', (p) => (p.walls[0].id = ''), 'walls.0.id'],
    [
      'a negative opening offset',
      (p) => (p.openings[0].offset = -1),
      'openings.0.offset',
    ],
    [
      'a negative sill height',
      (p) => (p.openings[1].sillHeight = -1),
      'openings.1.sillHeight',
    ],
  ])('rejects %s', (_label, change, path) => {
    expect(issuePaths(changed(change))).toContain(path)
  })

  it.each<[string, Record<string, unknown>]>([
    ['other units', { units: 'cm' }],
    ['another schema version', { schemaVersion: 2 }],
    ['an unknown top-level key', { notes: 'hello' }],
  ])('rejects %s', (_label, override) => {
    expect(planSchema.safeParse({ ...fullPlan(), ...override }).success).toBe(
      false,
    )
  })

  it('rejects an unknown opening type', () => {
    const plan = {
      ...fullPlan(),
      openings: [{ ...fullPlan().openings[0], type: 'gate' }],
    }
    expect(issuePaths(plan)).toContain('openings.0.type')
  })

  it('rejects an unknown key inside a nested object', () => {
    const plan = fullPlan()
    const input = { ...plan, items: [{ ...plan.items[0], colour: '#000000' }] }
    expect(planSchema.safeParse(input).success).toBe(false)
  })

  it('accepts an empty room name', () => {
    expect(
      planSchema.safeParse(changed((p) => (p.rooms[0].name = ''))).success,
    ).toBe(true)
  })

  it('rejects duplicate ids within a collection', () => {
    const plan = changed((p) => p.rooms.push({ ...p.rooms[0] }))
    expect(issuePaths(plan)).toContain('rooms.1.id')
  })

  it('rejects duplicate point ids within a room', () => {
    expect(
      issuePaths(changed((p) => (p.rooms[0].points[1].id = 'p1'))),
    ).toContain('rooms.0.points.1.id')
  })

  it('allows the same point id in different rooms', () => {
    const plan = changed((p) => p.rooms.push({ ...p.rooms[0], id: 'room-2' }))
    expect(planSchema.safeParse(plan).success).toBe(true)
  })

  it.each<[string, (plan: PlanDocument) => void, string]>([
    [
      'a missing room',
      (p) =>
        (p.openings[0].host = {
          kind: 'roomEdge',
          roomId: 'nope',
          pointId: 'p2',
        }),
      'openings.0.host.roomId',
    ],
    [
      'a missing point of an existing room',
      (p) =>
        (p.openings[0].host = {
          kind: 'roomEdge',
          roomId: 'room-1',
          pointId: 'nope',
        }),
      'openings.0.host.pointId',
    ],
    [
      'a missing wall',
      (p) => (p.openings[1].host = { kind: 'wall', wallId: 'nope' }),
      'openings.1.host.wallId',
    ],
  ])('rejects an opening hosted on %s', (_label, change, path) => {
    expect(issuePaths(changed(change))).toContain(path)
  })
})

describe('door and window openings', () => {
  const door = () => fullPlan().openings[0]
  const window = () => fullPlan().openings[1]
  const withOpening = (opening: unknown) =>
    planSchema.safeParse({ ...fullPlan(), openings: [opening] }).success

  it('requires a hinge and a swing side on a door', () => {
    const { hinge: _hinge, ...noHinge } = door() as Record<string, unknown>
    const { swing: _swing, ...noSwing } = door() as Record<string, unknown>
    expect(withOpening(noHinge)).toBe(false)
    expect(withOpening(noSwing)).toBe(false)
    expect(withOpening({ ...door(), hinge: 'end', swing: 'right' })).toBe(true)
    expect(withOpening({ ...door(), swing: 'up' })).toBe(false)
  })

  it('does not allow a hinge on a window', () => {
    expect(withOpening(window())).toBe(true)
    expect(withOpening({ ...window(), hinge: 'start' })).toBe(false)
  })
})

describe('schema version 3', () => {
  const ok = (change: (plan: PlanDocument) => void) =>
    planSchema.safeParse(changed(change)).success

  it('knows the kinds of rooms', () => {
    expect(ok((p) => (p.rooms[0].kind = 'terrace'))).toBe(true)
    expect(ok((p) => (p.rooms[0].kind = 'loggia'))).toBe(true)
    expect(ok((p) => Object.assign(p.rooms[0], { kind: 'garden' }))).toBe(false)
    expect(ok((p) => Object.assign(p.rooms[0], { kind: undefined }))).toBe(
      false,
    )
  })

  it('lets an edge be a wall, a railing or nothing', () => {
    expect(ok((p) => (p.rooms[0].points[0].boundary = 'railing'))).toBe(true)
    expect(ok((p) => (p.rooms[0].points[1].boundary = 'none'))).toBe(true)
    expect(
      ok((p) => Object.assign(p.rooms[0].points[0], { boundary: 'glass' })),
    ).toBe(false)
  })

  it('accepts rectangular, round and L-shaped furniture', () => {
    expect(ok((p) => (p.items[0].shape = { kind: 'ellipse' }))).toBe(true)
    expect(
      ok(
        (p) =>
          (p.items[0].shape = {
            kind: 'l',
            cutWidth: 1200,
            cutDepth: 400,
            cutSide: 'left',
          }),
      ),
    ).toBe(true)
    expect(ok((p) => Object.assign(p.items[0], { shape: undefined }))).toBe(
      false,
    )
    expect(
      ok((p) => Object.assign(p.items[0], { shape: { kind: 'star' } })),
    ).toBe(false)
  })

  it('needs the cut of an L to be smaller than the item', () => {
    const cut = (cutWidth: number, cutDepth: number) =>
      issuePaths(
        changed(
          (p) =>
            (p.items[0].shape = {
              kind: 'l',
              cutWidth,
              cutDepth,
              cutSide: 'right',
            }),
        ),
      )
    // The fixture item is 2200 wide and 950 deep.
    expect(cut(2200, 400)).toContain('items.0.shape.cutWidth')
    expect(cut(1000, 950)).toContain('items.0.shape.cutDepth')
    expect(cut(2199, 949)).toEqual([])
  })

  it('validates structures', () => {
    expect(ok((p) => (p.structures[0].height = 2400))).toBe(true)
    expect(ok((p) => (p.structures[0].shape = { kind: 'rect' }))).toBe(true)
    expect(ok((p) => (p.structures[0].width = 0))).toBe(false)
    expect(ok((p) => (p.structures[0].rotation = 360))).toBe(false)
    expect(
      ok((p) => Object.assign(p.structures[0], { shape: { kind: 'l' } })),
    ).toBe(false)
    expect(ok((p) => p.structures.push({ ...p.structures[0] }))).toBe(false)
    expect(ok((p) => Object.assign(p, { structures: undefined }))).toBe(false)
  })
})

describe('limits', () => {
  const ok = (change: (plan: PlanDocument) => void) =>
    planSchema.safeParse(changed(change)).success

  it('keeps coordinates and sizes within what a building can be', () => {
    expect(ok((p) => (p.rooms[0].points[0].x = MAX_COORDINATE))).toBe(true)
    expect(ok((p) => (p.rooms[0].points[0].x = MAX_COORDINATE + 1))).toBe(false)
    expect(ok((p) => (p.items[0].y = -MAX_COORDINATE - 1))).toBe(false)
    expect(ok((p) => (p.items[0].width = MAX_LENGTH + 1))).toBe(false)
    expect(ok((p) => (p.wallThickness = MAX_LENGTH + 1))).toBe(false)
    expect(ok((p) => (p.walls[0].b.x = 9e15))).toBe(false)
  })

  it('limits how many things a plan can hold', () => {
    expect(
      ok((p) => {
        const [item] = p.items
        p.items = Array.from({ length: MAX_ENTITIES + 1 }, (_, index) => ({
          ...item,
          id: `item-${index}`,
        }))
      }),
    ).toBe(false)
  })
})
