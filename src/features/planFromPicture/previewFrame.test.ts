import { describe, expect, it } from 'vitest'
import {
  MAX_ASPECT,
  MAX_ZOOM,
  clientToSheet,
  defaultFrame,
  draftBounds,
  keepOnSheet,
  panView,
  pixelsPerUnit,
  viewForKey,
  viewLimits,
  wheelFactor,
  zoomView,
  revealInView,
} from './previewFrame'
import type { DraftShapes } from './draftView'
import type { Point } from '#/domain'

const rect = (x: number, y: number, w: number, h: number): Point[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
]

/** A booklet page: 2000 × 1400, the plan 600 × 400 in the middle. */
const sheet = { width: 2000, height: 1400 }
const shapes: DraftShapes = {
  rooms: [
    {
      id: 'r1',
      name: 'Living room',
      outdoor: false,
      floor: rect(700, 500, 600, 400),
      walls: [rect(690, 490, 620, 10)],
    },
  ],
  openings: [
    { id: 'o1', type: 'door', a: { x: 800, y: 905 }, b: { x: 850, y: 905 } },
  ],
}

describe('draftBounds', () => {
  it('takes floors, walls and openings', () => {
    expect(draftBounds(shapes)).toEqual({
      x: 690,
      y: 490,
      width: 620,
      height: 415,
    })
  })

  it('is null for an empty draft', () => {
    expect(draftBounds({ rooms: [], openings: [] })).toBeNull()
  })
})

describe('defaultFrame', () => {
  it('is the whole sheet without a draft', () => {
    expect(defaultFrame(sheet, null, 10)).toEqual({
      x: 0,
      y: 0,
      width: 2000,
      height: 1400,
    })
    expect(defaultFrame(sheet, { rooms: [], openings: [] }, 10)).toEqual({
      x: 0,
      y: 0,
      width: 2000,
      height: 1400,
    })
  })

  it('frames the draft with a metre around it when that is more than a tenth', () => {
    // 10 mm a pixel: a metre is 100 px; a tenth of 620 is 62.
    const frame = defaultFrame(sheet, shapes, 10)
    // 590..1410 × 390..1005: 820 × 615, aspect 1.33, kept.
    expect(frame.x).toBeCloseTo(590)
    expect(frame.y).toBeCloseTo(390)
    expect(frame.width).toBeCloseTo(820)
    expect(frame.height).toBeCloseTo(615)
  })

  it('takes a tenth of the larger side when a metre is less, or the scale is unknown', () => {
    const big = defaultFrame(sheet, shapes, 100) // a metre is 10 px
    expect(big.x).toBeCloseTo(628)
    expect(big.width).toBeCloseTo(744)
    expect(defaultFrame(sheet, shapes, null)).toEqual(big)
  })

  it('keeps the margin on the sheet', () => {
    const corner: DraftShapes = {
      rooms: [
        {
          id: 'r',
          name: 'R',
          outdoor: false,
          floor: rect(20, 20, 1000, 600),
          walls: [],
        },
      ],
      openings: [],
    }
    const frame = defaultFrame(sheet, corner, 10)
    expect(frame.x).toBe(0)
    expect(frame.y).toBe(0)
    expect(frame.width).toBeCloseTo(1120)
  })

  it('widens a tall draft to a square, about its middle', () => {
    const tall: DraftShapes = {
      rooms: [
        {
          id: 'r',
          name: 'R',
          outdoor: false,
          floor: rect(900, 200, 200, 1000),
          walls: [],
        },
      ],
      openings: [],
    }
    const frame = defaultFrame(sheet, tall, null)
    // 100 px of margin: 400 × 1200 (100..1300 down), widened to 1200 about x = 1000.
    expect(frame.height).toBeCloseTo(1200)
    expect(frame.width).toBeCloseTo(1200)
    expect(frame.x + frame.width / 2).toBeCloseTo(1000)
  })

  it('heightens a very flat draft to twice as wide as high', () => {
    const flat: DraftShapes = {
      rooms: [
        {
          id: 'r',
          name: 'R',
          outdoor: false,
          floor: rect(200, 600, 1600, 100),
          walls: [],
        },
      ],
      openings: [],
    }
    const frame = defaultFrame(sheet, flat, null)
    expect(frame.width / frame.height).toBeCloseTo(MAX_ASPECT)
    expect(frame.y + frame.height / 2).toBeCloseTo(650)
  })

  it('centres a frame wider than the sheet on it', () => {
    const narrowSheet = { width: 500, height: 2000 }
    const tall: DraftShapes = {
      rooms: [
        {
          id: 'r',
          name: 'R',
          outdoor: false,
          floor: rect(50, 100, 400, 1800),
          walls: [],
        },
      ],
      openings: [],
    }
    const frame = defaultFrame(narrowSheet, tall, null)
    expect(frame.width).toBeCloseTo(2000)
    expect(frame.x).toBeCloseTo(-750)
  })
})

describe('zoom and pan', () => {
  const frame = { x: 500, y: 400, width: 1000, height: 700 }
  const limits = viewLimits(sheet, frame)

  it('limits the zoom to the whole sheet and a bit, and to eight times the frame', () => {
    expect(limits.minWidth).toBeCloseTo(1000 / MAX_ZOOM)
    // The whole sheet at this shape: 2000 wide (1400 × 1.43 = 2000), and 10 % more.
    expect(limits.maxWidth).toBeCloseTo(2200)
  })

  it('keeps the point under the pointer in place', () => {
    const at = { x: 600, y: 500 }
    const zoomed = zoomView(frame, 2, at, limits, sheet)
    expect(zoomed.width).toBeCloseTo(500)
    expect(zoomed.height).toBeCloseTo(350)
    expect(zoomed.x).toBeCloseTo(550)
    expect(zoomed.y).toBeCloseTo(450)
  })

  it('stops at the limits', () => {
    const mid = { x: 1000, y: 750 }
    expect(zoomView(frame, 100, mid, limits, sheet).width).toBeCloseTo(125)
    const out = zoomView(frame, 0.01, mid, limits, sheet)
    expect(out.width).toBeCloseTo(2200)
    expect(out.height).toBeCloseTo(1540)
  })

  it('keeps the middle of the view on the sheet', () => {
    const moved = panView(frame, -5000, 5000, sheet)
    expect(moved.x + moved.width / 2).toBe(0)
    expect(moved.y + moved.height / 2).toBe(1400)
    expect(keepOnSheet(frame, sheet)).toEqual(frame)
  })

  it('answers the keys', () => {
    expect(viewForKey(frame, 'ArrowRight', frame, limits, sheet)?.x).toBe(600)
    expect(viewForKey(frame, 'ArrowUp', frame, limits, sheet)?.y).toBe(330)
    expect(viewForKey(frame, '+', frame, limits, sheet)?.width).toBeCloseTo(
      1000 / 1.5,
    )
    expect(viewForKey(frame, '-', frame, limits, sheet)?.width).toBeCloseTo(
      1500,
    )
    const away = panView(frame, 300, 0, sheet)
    expect(viewForKey(away, '0', frame, limits, sheet)).toEqual(frame)
    expect(viewForKey(frame, 'a', frame, limits, sheet)).toBeNull()
  })
})

describe('the screen and the sheet', () => {
  const view = { x: 100, y: 200, width: 400, height: 200 }

  it('reads a point in an element of the same shape', () => {
    const element = { left: 10, top: 20, width: 800, height: 400 }
    expect(pixelsPerUnit(element, view)).toBe(2)
    expect(clientToSheet(element, view, { x: 410, y: 220 })).toEqual({
      x: 300,
      y: 300,
    })
  })

  it('reads a point in an element taller than the view (centred)', () => {
    const element = { left: 0, top: 0, width: 400, height: 400 }
    // Scale 1, the view drawn 100 px down.
    expect(clientToSheet(element, view, { x: 0, y: 100 })).toEqual({
      x: 100,
      y: 200,
    })
  })
})

describe('wheelFactor', () => {
  it('zooms in when the wheel turns up, out when down', () => {
    expect(wheelFactor(-100, 0)).toBeGreaterThan(1)
    expect(wheelFactor(100, 0)).toBeLessThan(1)
    expect(wheelFactor(-3, 1)).toBeCloseTo(wheelFactor(-48, 0))
  })

  it('takes a big jump as a small step', () => {
    expect(wheelFactor(-10_000, 0)).toBeCloseTo(Math.exp(0.4))
  })
})

describe('what gets the focus', () => {
  const page = { width: 1000, height: 800 }
  const view = { x: 100, y: 100, width: 200, height: 200 }
  it('is brought to the middle when it is out of the view', () => {
    expect(
      revealInView(view, { x: 600, y: 300 }, { x: 600, y: 340 }, page),
    ).toEqual({ x: 500, y: 220, width: 200, height: 200 })
  })
  it('moves nothing when it is seen', () => {
    expect(
      revealInView(view, { x: 120, y: 120 }, { x: 160, y: 120 }, page),
    ).toBe(view)
  })
})
