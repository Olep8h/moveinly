import { describe, expect, it } from 'vitest'
import { planSchema } from './schema'
import type { PlanDocument } from './schema'

function fullPlan(): PlanDocument {
  return {
    schemaVersion: 2,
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
      schemaVersion: 2,
      units: 'mm',
      ceilingHeight: 2600,
      wallThickness: 150,
      rooms: [],
      walls: [],
      openings: [],
      items: [],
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
    ['another schema version', { schemaVersion: 1 }],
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
