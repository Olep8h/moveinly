import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, createWall } from './factory'
import {
  DEFAULT_DOOR,
  DEFAULT_WINDOW,
  clampOpeningOffset,
  createOpening,
  doorSwingArea,
  findOpeningAt,
  findOpeningHostAt,
  inwardSwing,
  isFloorLength,
  isLeafBlocked,
  isOpeningSpanFree,
  openingHostLine,
  openingSymbol,
  reconcileOpenings,
  slidingLeafSpan,
} from './openings'
import { parsePlan } from './migrations'
import type { OpeningHost, PlanDocument } from './schema'

// A 4 x 3 m room with its corner at the origin; points run clockwise on screen.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const wall = createWall({ a: { x: 1000, y: 1000 }, b: { x: 3000, y: 1000 } })
const base: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  walls: [wall],
}

const topEdge: OpeningHost = {
  kind: 'roomEdge',
  roomId: room.id,
  pointId: room.points[0].id,
}
const leftEdge: OpeningHost = {
  kind: 'roomEdge',
  roomId: room.id,
  pointId: room.points[3].id,
}
const onWall: OpeningHost = { kind: 'wall', wallId: wall.id }

function lineOf(host: OpeningHost, plan: PlanDocument = base) {
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('host has no line')
  return line
}

describe('openingHostLine', () => {
  it('runs along a room edge, with the wall band on the outer side', () => {
    expect(lineOf(topEdge)).toMatchObject({
      start: { x: 0, y: 0 },
      end: { x: 4000, y: 0 },
      direction: { x: 1, y: 0 },
      length: 4000,
      // Left of the direction is up on screen, which is outside the room.
      bandFrom: 0,
      bandTo: 150,
    })
  })

  it('puts the band on the right when the outside is on the right', () => {
    const reversed = { ...room, points: [...room.points].reverse() }
    const host: OpeningHost = {
      kind: 'roomEdge',
      roomId: room.id,
      // Reversed, the edge from (4000, 0) to (0, 0) starts at the old second point.
      pointId: room.points[1].id,
    }
    expect(lineOf(host, { ...base, rooms: [reversed] })).toMatchObject({
      start: { x: 4000, y: 0 },
      end: { x: 0, y: 0 },
      bandFrom: -150,
      bandTo: 0,
    })
  })

  it('uses the thickness set on the edge', () => {
    const thick = {
      ...room,
      points: room.points.map((point, index) =>
        index === 0 ? { ...point, wallThickness: 400 } : point,
      ),
    }
    expect(lineOf(topEdge, { ...base, rooms: [thick] }).bandTo).toBe(400)
  })

  it('runs along the centre line of a free wall, with the band on both sides', () => {
    expect(lineOf(onWall)).toMatchObject({
      start: { x: 1000, y: 1000 },
      length: 2000,
      bandFrom: -50,
      bandTo: 50,
    })
  })

  it('is null for a host that does not exist', () => {
    expect(
      openingHostLine(base, { kind: 'wall', wallId: 'missing' }),
    ).toBeNull()
    expect(openingHostLine(base, { ...topEdge, pointId: 'missing' })).toBeNull()
  })
})

describe('createOpening', () => {
  it('makes a door of the default size that opens into the room', () => {
    const door = createOpening('door', topEdge, 500, lineOf(topEdge))
    expect(door).toMatchObject({
      type: 'door',
      host: topEdge,
      offset: 500,
      ...DEFAULT_DOOR,
      hinge: 'start',
      swing: 'right',
    })
    expect(() => parsePlan({ ...base, openings: [door] })).not.toThrow()
  })

  it('makes a window with a sill', () => {
    const window = createOpening('window', onWall, 100, lineOf(onWall))
    expect(window).toMatchObject({ type: 'window', ...DEFAULT_WINDOW })
    expect(window).not.toHaveProperty('hinge')
    expect(() => parsePlan({ ...base, openings: [window] })).not.toThrow()
  })
})

describe('inwardSwing', () => {
  it('is the side away from the wall band of a room edge', () => {
    expect(inwardSwing(lineOf(topEdge))).toBe('right')
    expect(inwardSwing({ ...lineOf(topEdge), bandFrom: -150, bandTo: 0 })).toBe(
      'left',
    )
  })

  it('is left for a free wall, which has no inside', () => {
    expect(inwardSwing(lineOf(onWall))).toBe('left')
  })
})

describe('openingSymbol', () => {
  it('cuts the whole wall band for the width of the opening', () => {
    const door = createOpening('door', topEdge, 500, lineOf(topEdge))
    expect(openingSymbol(lineOf(topEdge), door).polygon).toEqual([
      { x: 500, y: 0 },
      { x: 1300, y: 0 },
      { x: 1300, y: -150 },
      { x: 500, y: -150 },
    ])
  })

  it('draws a door leaf from the hinge, and an arc to the closed position', () => {
    const door = createOpening('door', topEdge, 500, lineOf(topEdge))
    const symbol = openingSymbol(lineOf(topEdge), door)
    // Hinged at the start, opening into the room (down on screen).
    expect(symbol.leaf).toEqual([
      { x: 500, y: 0 },
      { x: 500, y: 800 },
    ])
    const arc = symbol.arc ?? []
    expect(arc[0]).toEqual({ x: 500, y: 800 })
    expect(arc.at(-1)?.x).toBeCloseTo(1300)
    expect(arc.at(-1)?.y).toBeCloseTo(0)
    // Every point of the arc is one door width from the hinge.
    for (const point of arc)
      expect(Math.hypot(point.x - 500, point.y)).toBeCloseTo(800)
  })

  it('moves the hinge and the side when the door is flipped', () => {
    const door = {
      ...createOpening('door', topEdge, 500, lineOf(topEdge)),
      hinge: 'end',
      swing: 'left',
    } as const
    // Hinged at the far side, opening outwards: the leaf starts on the outer face of the wall.
    expect(openingSymbol(lineOf(topEdge), door).leaf).toEqual([
      { x: 1300, y: -150 },
      { x: 1300, y: -950 },
    ])
  })

  it('draws a window as a pane in the middle of the wall', () => {
    const window = createOpening('window', onWall, 400, lineOf(onWall))
    const symbol = openingSymbol(lineOf(onWall), window)
    expect(symbol.glass).toEqual([
      { x: 1400, y: 1000 },
      { x: 2600, y: 1000 },
    ])
    expect(symbol.leaf).toBeUndefined()
  })
})

describe('clampOpeningOffset', () => {
  it('keeps the opening inside its host', () => {
    expect(clampOpeningOffset(4000, 800, -50)).toBe(0)
    expect(clampOpeningOffset(4000, 800, 3900)).toBe(3200)
    expect(clampOpeningOffset(4000, 800, 1000.4)).toBe(1000)
  })

  it('is null when the opening is wider than the host', () => {
    expect(clampOpeningOffset(700, 800, 0)).toBeNull()
  })
})

describe('isOpeningSpanFree', () => {
  const door = createOpening('door', topEdge, 500, lineOf(topEdge))
  const plan = { ...base, openings: [door] }

  it('is false where another opening on the same host is in the way', () => {
    expect(isOpeningSpanFree(plan, topEdge, 1200, 800)).toBe(false)
    expect(isOpeningSpanFree(plan, topEdge, 1300, 800)).toBe(true)
  })

  it('ignores other hosts and the opening being moved', () => {
    expect(isOpeningSpanFree(plan, leftEdge, 600, 800)).toBe(true)
    expect(isOpeningSpanFree(plan, topEdge, 600, 800, door.id)).toBe(true)
  })
})

describe('findOpeningHostAt', () => {
  it('finds the room edge whose wall is under the point', () => {
    const hit = findOpeningHostAt(base, { x: 1000, y: -75 }, 0)
    expect(hit?.host).toEqual(topEdge)
    expect(hit?.along).toBe(1000)
  })

  it('finds a free wall', () => {
    expect(findOpeningHostAt(base, { x: 1500, y: 1020 }, 0)?.host).toEqual(
      onWall,
    )
  })

  it('reaches as far as the tolerance, and picks the nearest host', () => {
    expect(findOpeningHostAt(base, { x: 2000, y: 400 }, 100)).toBeNull()
    expect(findOpeningHostAt(base, { x: 2000, y: 400 }, 600)?.host).toEqual(
      topEdge,
    )
    expect(findOpeningHostAt(base, { x: 2000, y: 600 }, 600)?.host).toEqual(
      onWall,
    )
  })

  it('keeps the position within the host near its ends', () => {
    expect(findOpeningHostAt(base, { x: 900, y: 1000 }, 200)?.along).toBe(0)
  })
})

describe('edges that are not walls', () => {
  it('are not offered as a place for a door or window', () => {
    const open = {
      ...room,
      points: room.points.map((point, index) =>
        index === 0 ? { ...point, boundary: 'railing' as const } : point,
      ),
    }
    // Right on the railing of the top edge: the nearest wall is one of the side walls.
    const hit = findOpeningHostAt(
      { ...base, rooms: [open], walls: [] },
      { x: 2000, y: -20 },
      5000,
    )
    expect(hit).not.toBeNull()
    expect(hit?.host).not.toEqual(topEdge)
  })
})

describe('findOpeningAt', () => {
  const door = createOpening('door', topEdge, 500, lineOf(topEdge))
  const plan = { ...base, openings: [door] }

  it('finds the opening under a point in the wall', () => {
    expect(findOpeningAt(plan, { x: 900, y: -75 })?.id).toBe(door.id)
    expect(findOpeningAt(plan, { x: 1400, y: -75 })).toBeNull()
  })

  it('reaches a little past the wall with a tolerance', () => {
    expect(findOpeningAt(plan, { x: 900, y: 30 })).toBeNull()
    expect(findOpeningAt(plan, { x: 900, y: 30 }, 40)?.id).toBe(door.id)
  })
})

describe('reconcileOpenings', () => {
  const door = createOpening('door', topEdge, 3000, lineOf(topEdge))

  it('returns the same plan when every opening still fits', () => {
    const plan = { ...base, openings: [door] }
    expect(reconcileOpenings(plan)).toBe(plan)
  })

  it('pulls an opening back inside a host that got shorter', () => {
    const narrower = createRectRoom({ x: 0, y: 0, width: 3500, depth: 3000 })
    const shrunk = {
      ...room,
      points: room.points.map((point, index) => ({
        ...point,
        x: narrower.points[index].x,
      })),
    }
    const plan = { ...base, rooms: [shrunk], openings: [door] }
    expect(reconcileOpenings(plan)?.openings[0].offset).toBe(2700)
  })

  it('is null when an opening no longer fits its host', () => {
    const tiny = {
      ...room,
      points: room.points.map((point) => ({ ...point, x: point.x / 10 })),
    }
    expect(
      reconcileOpenings({ ...base, rooms: [tiny], openings: [door] }),
    ).toBeNull()
  })

  it('is null when two openings would end up on top of each other', () => {
    const other = createOpening('window', topEdge, 1500, lineOf(topEdge))
    const shrunk = {
      ...room,
      points: room.points.map((point) => ({ ...point, x: point.x / 2 })),
    }
    expect(
      reconcileOpenings({ ...base, rooms: [shrunk], openings: [door, other] }),
    ).toBeNull()
  })
})

describe('doorSwingArea', () => {
  it('is the quarter circle the leaf sweeps, from the hinge', () => {
    const door = createOpening('door', topEdge, 500, lineOf(topEdge))
    const area = doorSwingArea(lineOf(topEdge), door)
    // Hinged at (500, 0), 800 wide, opening into the room (down on screen).
    expect(area[0]).toEqual({ x: 500, y: 0 })
    expect(area[1]).toEqual({ x: 500, y: 800 })
    expect(area.at(-1)?.x).toBeCloseTo(1300)
    expect(area.at(-1)?.y).toBeCloseTo(0)
    expect(
      doorSwingArea(
        lineOf(onWall),
        createOpening('window', onWall, 0, lineOf(onWall)),
      ),
    ).toEqual([])
  })
})

describe('doors that do not swing, passages and low windows', () => {
  const door = createOpening('door', topEdge, 1000, lineOf(topEdge))
  if (door.type !== 'door') throw new Error('not a door')

  it('draws a sliding door as a leaf beside the opening, on the face it runs along', () => {
    // Slides to the start side (x 200..1000), on the room side of the top wall (y = 0, down on screen).
    const symbol = openingSymbol(lineOf(topEdge), {
      ...door,
      operation: 'sliding',
    })
    expect(symbol.arc).toBeUndefined()
    expect(symbol.pocket).toBeUndefined()
    expect(symbol.leaf).toEqual([
      { x: 200, y: 40 },
      { x: 1000, y: 40 },
    ])
    // The way it travels: from where it is parked across the opening.
    expect(symbol.track).toEqual([
      { x: 200, y: 40 },
      { x: 1800, y: 40 },
    ])
    const other = openingSymbol(lineOf(topEdge), {
      ...door,
      operation: 'sliding',
      hinge: 'end',
      swing: 'left',
    })
    expect(other.leaf).toEqual([
      { x: 1800, y: -190 },
      { x: 2600, y: -190 },
    ])
  })

  it('draws a pocket door as a slot in the wall beside the opening', () => {
    const symbol = openingSymbol(lineOf(topEdge), {
      ...door,
      operation: 'pocket',
    })
    expect(symbol.leaf).toBeUndefined()
    expect(symbol.arc).toBeUndefined()
    // In the middle of the 150 mm wall, 50 mm thick, from x 200 to 1000.
    expect(symbol.pocket).toEqual([
      { x: 200, y: -50 },
      { x: 1000, y: -50 },
      { x: 1000, y: -100 },
      { x: 200, y: -100 },
    ])
  })

  it('draws a passage as a gap and nothing else', () => {
    const passage = createOpening('passage', topEdge, 1000, lineOf(topEdge))
    const symbol = openingSymbol(lineOf(topEdge), passage)
    expect(symbol.polygon).toHaveLength(4)
    expect(Object.keys(symbol)).toEqual(['polygon'])
  })

  it('draws a window that reaches the floor with two panes', () => {
    const window = createOpening('window', topEdge, 1000, lineOf(topEdge))
    expect(openingSymbol(lineOf(topEdge), window).secondGlass).toBeUndefined()
    const tall = { ...window, sillHeight: 0, height: 2100 }
    const symbol = openingSymbol(lineOf(topEdge), tall)
    expect(symbol.glass).toEqual([
      { x: 1000, y: -50 },
      { x: 2200, y: -50 },
    ])
    expect(symbol.secondGlass).toEqual([
      { x: 1000, y: -100 },
      { x: 2200, y: -100 },
    ])
    expect(isFloorLength(tall)).toBe(true)
    expect(isFloorLength(window)).toBe(false)
  })

  it('sweeps no floor unless it swings', () => {
    expect(
      doorSwingArea(lineOf(topEdge), { ...door, operation: 'sliding' }),
    ).toEqual([])
    expect(
      doorSwingArea(lineOf(topEdge), { ...door, operation: 'pocket' }),
    ).toEqual([])
    expect(doorSwingArea(lineOf(topEdge), door).length).toBeGreaterThan(3)
  })

  it('knows when a sliding or pocket leaf has no wall to go to', () => {
    const sliding = { ...door, operation: 'sliding' as const }
    const plan = { ...base, openings: [sliding] }
    expect(slidingLeafSpan(sliding)).toEqual([200, 1000])
    expect(isLeafBlocked(plan, sliding)).toBe(false)
    // Too near the corner: the leaf would stick out of the wall.
    const atCorner = { ...sliding, offset: 300 }
    expect(isLeafBlocked({ ...base, openings: [atCorner] }, atCorner)).toBe(
      true,
    )
    // To the other side there is wall enough.
    const toEnd = { ...atCorner, hinge: 'end' as const }
    expect(slidingLeafSpan(toEnd)).toEqual([1100, 1900])
    expect(isLeafBlocked({ ...base, openings: [toEnd] }, toEnd)).toBe(false)
    // A window where the leaf goes.
    const window = createOpening('window', topEdge, 1400, lineOf(topEdge))
    expect(isLeafBlocked({ ...base, openings: [toEnd, window] }, toEnd)).toBe(
      true,
    )
    expect(isLeafBlocked(plan, door)).toBe(false)
  })
})
