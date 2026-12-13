// A furnished flat for the phone's specs (`e2e/mobile/`) and pictures: a living room 5 × 4 m and
// a bedroom 3.5 × 4 m, a sofa that is a product, and a few pieces without one.
import { accountProject, emptyPlan } from './accountProjects'
import type { Page } from '@playwright/test'
import type { AccountProject } from './accountProjects'

const point = (id: string, x: number, y: number) => ({ id, x, y })

function item(
  id: string,
  kind: string,
  name: string,
  [x, y, width, depth, height]: number[],
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    name,
    kind,
    x,
    y,
    rotation: 0,
    width,
    depth,
    height,
    elevation: 0,
    color: '#fbc1b8',
    shape: { kind: 'rect' },
    ...extra,
  }
}

const door = (id: string, roomId: string, pointId: string, offset: number) => ({
  id,
  type: 'door',
  host: { kind: 'roomEdge', roomId, pointId },
  offset,
  width: 800,
  height: 2000,
  sillHeight: 0,
  hinge: 'start',
  swing: 'right',
  operation: 'swing',
})

const window_ = (
  id: string,
  roomId: string,
  pointId: string,
  offset: number,
) => ({
  id,
  type: 'window',
  host: { kind: 'roomEdge', roomId, pointId },
  offset,
  width: 1400,
  height: 1500,
  sillHeight: 850,
})

/** The flat as the account holds it (it has a server revision: "Send link" offers the link). */
export const PHONE_FLAT: AccountProject = {
  ...accountProject('5b0c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d', 'Karlín flat', 30),
  plan: {
    ...emptyPlan(),
    rooms: [
      {
        id: 'living',
        name: 'Living room',
        kind: 'room',
        points: [
          point('l1', 0, 0),
          point('l2', 5000, 0),
          point('l3', 5000, 4000),
          point('l4', 0, 4000),
        ],
      },
      {
        id: 'bedroom',
        name: 'Bedroom',
        kind: 'room',
        points: [
          point('b1', 5150, 0),
          point('b2', 8650, 0),
          point('b3', 8650, 4000),
          point('b4', 5150, 4000),
        ],
      },
    ],
    openings: [
      door('front', 'living', 'l3', 600),
      door('bed-door', 'living', 'l2', 2800),
      window_('w-living', 'living', 'l1', 1800),
      window_('w-bed', 'bedroom', 'b1', 1000),
    ],
    items: [
      item('sofa', 'sofa', 'Sofa', [2500, 3450, 2200, 950, 800], {
        productId: 'p-sofa',
      }),
      item('rug', 'rug', 'Rug', [2500, 2300, 2000, 1400, 10]),
      item(
        'table',
        'coffee_table',
        'Coffee table',
        [2500, 2300, 1000, 600, 450],
      ),
      item('tv', 'tv_stand', 'TV stand', [2500, 250, 1600, 400, 500]),
      item('chair', 'armchair', 'Armchair', [700, 1800, 800, 800, 800]),
      item('bed', 'bed', 'Double bed', [6900, 2200, 1600, 2000, 500]),
      item('wardrobe', 'wardrobe', 'Wardrobe', [7900, 600, 1200, 600, 2100]),
    ],
    products: [
      {
        id: 'p-sofa',
        name: 'Arlo 3-seat sofa',
        url: 'https://www.bonami.cz/p/arlo',
        store: 'Bonami',
        price: 1899000,
        currency: 'CZK',
        bought: false,
      },
    ],
  },
}

const rect = (id: string, [x, y, width, depth]: number[]) => [
  point(`${id}-1`, x, y),
  point(`${id}-2`, x + width, y),
  point(`${id}-3`, x + width, y + depth),
  point(`${id}-4`, x, y + depth),
]

/**
 * A wide flat of four rooms and a balcony whose captions and lengths ran over each other on a
 * phone (the owner's review, 2026-12-13): a plan 14 m wide is drawn at about 25 px a metre.
 */
export const BUSY_FLAT: AccountProject = {
  ...accountProject('7c1d2e3f-4a50-4b6c-9d7e-8f9a0b1c2d3e', 'Wide flat', 30),
  plan: {
    ...emptyPlan(),
    rooms: [
      {
        id: 'balcony',
        name: '',
        kind: 'balcony',
        at: [-2450, 3000, 2300, 900],
      },
      { id: 'r1', name: 'Room 1', kind: 'room', at: [0, 0, 1800, 3900] },
      { id: 'r2', name: 'Room 2', kind: 'room', at: [1950, 0, 5300, 3900] },
      { id: 'r3', name: 'Room 3', kind: 'room', at: [7400, 0, 2000, 3900] },
      { id: 'r4', name: 'Room 4', kind: 'room', at: [9550, 0, 1500, 5400] },
    ].map(({ at, ...room }) => ({ ...room, points: rect(room.id, at) })),
    openings: [door('front', 'r2', 'r2-3', 600)],
    items: [
      item('sofa', 'sofa', 'Sofa, 3-seater', [4600, 3350, 2000, 950, 800]),
      item('rug', 'rug', 'Rug', [4600, 2100, 2000, 1400, 10]),
      item('bed', 'bed', 'Double bed', [8400, 1100, 1600, 2000, 500]),
      item('tv', 'tv_stand', 'TV stand', [4600, 250, 1600, 400, 500]),
    ],
  },
}

/** A flat open on the plan, its canvas drawn. */
export async function openPhoneFlat(page: Page, flat = PHONE_FLAT) {
  await page.goto(`/projects/${flat.id}`)
  await page.locator('canvas').first().waitFor({ timeout: 20_000 })
}

/**
 * Taps the plan where a plan point (millimetres) is on screen. The canvas exposes no positions,
 * so the point is found from the view the editor fits the plan into: the test reads it from the
 * canvas's own size and the plan's box (`fittedViewport` would be the same) by asking the page.
 */
export async function tapPlanAt(page: Page, at: { x: number; y: number }) {
  const screen = await screenPointOf(page, at)
  await page.touchscreen.tap(screen.x, screen.y)
}

/** Where a plan point is on screen, from the scale bar's view of the plan (the store is not reachable). */
export async function screenPointOf(page: Page, at: { x: number; y: number }) {
  const box = await page.getByTestId('editor-canvas').boundingBox()
  if (!box) throw new Error('no canvas')
  const view = await page.getByTestId('editor-canvas').getAttribute('data-view')
  if (!view) throw new Error('the canvas does not say its view')
  const [scale, offsetX, offsetY] = view.split(',').map(Number)
  return {
    x: box.x + offsetX + at.x * scale,
    y: box.y + offsetY + at.y * scale,
  }
}
