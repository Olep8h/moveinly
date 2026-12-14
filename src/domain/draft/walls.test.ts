import { describe, expect, it } from 'vitest'
import { closeGaps } from './walls'
import { contourOf, squareContours } from './squaring'
import type { RoomKind } from '../plan/schema'
import type { Point } from '../geometry/vec'

const rect = (x: number, y: number, w: number, h: number): Point[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
]

function run(
  rooms: Array<{ kind?: RoomKind; contour: Point[] }>,
  outline: Point[] | null = null,
) {
  const { classes, rooms: rings } = squareContours(rooms.map((r) => r.contour))
  const result = closeGaps(
    rooms.map((room, i) => ({
      kind: room.kind ?? 'room',
      edges: rings[i] ?? [],
    })),
    classes,
    outline,
  )
  return {
    ...result,
    contours: result.rooms.map((edges) => contourOf(edges, classes)),
  }
}

const xs = (points: Point[] | null) => (points ?? []).map((p) => p.x)
const ys = (points: Point[] | null) => (points ?? []).map((p) => p.y)

describe('closeGaps', () => {
  it('sets every partition to the median gap, moving both faces about the middle', () => {
    const result = run([
      { contour: rect(0, 0, 3000, 3000) },
      { contour: rect(3160, 0, 2000, 3000) },
      { contour: rect(0, 3120, 3000, 2000) },
    ])
    expect(result.partition).toBe(120)
    const [a, b, c] = result.contours
    expect(Math.max(...xs(a))).toBe(3020)
    expect(Math.min(...xs(b))).toBe(3140)
    expect(Math.max(...ys(a))).toBe(3000)
    expect(Math.min(...ys(c))).toBe(3120)
    expect(result.roles[0]).toEqual([
      'exterior',
      'partition',
      'partition',
      'exterior',
    ])
  })

  it('pulls apart two rooms that overlap, to one wall between them', () => {
    const result = run([
      { contour: rect(0, 0, 3000, 3000) },
      { contour: rect(2900, 0, 2000, 3000) },
    ])
    expect(result.partition).toBe(150)
    const [a, b] = result.contours
    expect(Math.max(...xs(a))).toBe(2875)
    expect(Math.min(...xs(b))).toBe(3025)
  })

  it('keeps a partition within 80-300 mm', () => {
    const thin = run([
      { contour: rect(0, 0, 3000, 3000) },
      { contour: rect(3040, 0, 2000, 3000) },
    ])
    expect(thin.partition).toBe(80)
  })

  it('takes the wall between a room and its balcony as an exterior wall', () => {
    const result = run([
      { contour: rect(0, 0, 4000, 3000) },
      { kind: 'balcony', contour: rect(0, 3450, 4000, 1200) },
    ])
    expect(result.exterior).toBe(450)
    expect(result.partition).toBe(150)
    expect(result.roles[0][2]).toBe('exterior')
    // The balcony's own sides away from the house are railings.
    expect(result.roles[1]).toEqual([
      'exterior',
      'railing',
      'railing',
      'railing',
    ])
  })

  it('measures exterior walls against the outline', () => {
    const result = run(
      [{ contour: rect(0, 0, 4000, 3000) }],
      rect(-350, -350, 4700, 3700),
    )
    expect(result.exterior).toBe(350)
    expect(result.roles[0]).toEqual([
      'exterior',
      'exterior',
      'exterior',
      'exterior',
    ])
  })

  it('keeps exterior walls within 200-600 mm', () => {
    const result = run(
      [{ contour: rect(0, 0, 4000, 3000) }],
      rect(-100, -100, 4200, 3200),
    )
    expect(result.exterior).toBe(200)
  })

  it('uses 150 mm partitions and 300 mm exterior walls when nothing can be measured', () => {
    const result = run([{ contour: rect(0, 0, 4000, 3000) }])
    expect(result.partition).toBe(150)
    expect(result.exterior).toBe(300)
  })

  it('does not take rooms that overlap by more than 400 mm as neighbours', () => {
    const result = run([
      { contour: rect(0, 0, 3000, 3000) },
      { contour: rect(2550, 0, 2000, 3000) },
    ])
    const [a, b] = result.contours
    expect(Math.max(...xs(a))).toBe(3000)
    expect(Math.min(...xs(b))).toBe(2550)
  })

  it('lines up the rooms along one side of a corridor', () => {
    const result = run([
      { contour: rect(0, 0, 6000, 1200) },
      { contour: rect(0, 1310, 3000, 3000) },
      { contour: rect(3150, 1330, 2850, 3000) },
    ])
    const [, b, c] = result.contours
    expect(Math.min(...ys(b))).toBe(Math.min(...ys(c)))
  })
})

describe('closeGaps: exterior walls', () => {
  it('puts the outer faces of one wall drawn with a small step on one line', () => {
    const result = run([
      { contour: rect(0, 0, 4000, 3000) },
      { contour: rect(4150, 80, 2000, 2920) },
    ])
    const [a, b] = result.contours
    expect(Math.min(...ys(a))).toBe(0)
    expect(Math.min(...ys(b))).toBe(0)
  })

  it('leaves a step of 150 mm or more, and faces of another wall', () => {
    const step = run([
      { contour: rect(0, 0, 4000, 3000) },
      { contour: rect(4150, 160, 2000, 2840) },
    ])
    expect(Math.min(...ys(step.contours[1]))).toBe(160)
    const far = run([
      { contour: rect(0, 0, 3000, 3000) },
      { contour: rect(9000, 80, 2000, 2920) },
    ])
    expect(Math.min(...ys(far.contours[1]))).toBe(80)
  })

  it('gives each outer face the band drawn outside it, out to the outline', () => {
    // 300 mm on the left and the top, 500 mm on the right and the bottom.
    const result = run(
      [{ contour: rect(0, 0, 4000, 3000) }],
      rect(-300, -300, 4800, 3800),
    )
    expect(result.thicknesses[0]).toEqual([300, 500, 500, 300])
  })

  it('takes the plan’s exterior thickness where the outline does not run along a face', () => {
    const result = run([{ contour: rect(0, 0, 4000, 3000) }])
    expect(result.thicknesses[0]).toEqual([300, 300, 300, 300])
  })
})
