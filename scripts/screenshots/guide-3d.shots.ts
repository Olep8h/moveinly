// The still of the 3D view on `/cs/navrh-interieru-online` (owner, 2026-12-18: a picture of our own
// model in place of a live 3D trial). A made-up 2+kk with furniture, opened in the editor's 3D
// view, photographed at twice the pixels. Not part of the e2e suite. Against the build on E2E_PORT:
//   pnpm build
//   E2E_PORT=3118 CI=1 pnpm exec playwright test -c scripts/screenshots/playwright.config.ts guide-3d.shots.ts
// It writes a PNG to GUIDE_3D_OUT (a folder outside the repo); `cwebp` makes the page's two WebP
// files from it (`public/guides/navrh-3d-720.webp` and `-1440.webp`, see the brief).
import { mkdirSync } from 'node:fs'
import { expect, test } from '../../e2e/fixtures'
import { accountProject } from '../../e2e/support/accountProjects'

const OUT = process.env.GUIDE_3D_OUT ?? ''

const point = (id: string, x: number, y: number) => ({ id, x, y })
const room = (id: string, name: string, [x0, y0, x1, y1]: number[]) => ({
  id,
  name,
  kind: 'room',
  points: [
    point(`${id}-a`, x0, y0),
    point(`${id}-b`, x1, y0),
    point(`${id}-c`, x1, y1),
    point(`${id}-d`, x0, y1),
  ],
})
const host = (roomId: string, corner: 'a' | 'b' | 'c' | 'd') => ({
  kind: 'roomEdge',
  roomId,
  pointId: `${roomId}-${corner}`,
})
const window_ = (
  id: string,
  on: ReturnType<typeof host>,
  at: number,
  width: number,
) => ({
  id,
  type: 'window',
  host: on,
  offset: at,
  width,
  height: 1500,
  sillHeight: 900,
})
const door = (
  id: string,
  on: ReturnType<typeof host>,
  at: number,
  width: number,
) => ({
  id,
  type: 'door',
  host: on,
  offset: at,
  width,
  height: 2000,
  sillHeight: 0,
  hinge: 'start',
  swing: 'left',
  operation: 'swing',
})
const WOOD = '#c9a47e'
const LIGHT = '#eeeae3'
const SAGE = '#8f9f8c'
const DARK = '#5b5751'
let next = 0
const item = (
  kind: string,
  [x, y, width, depth, height]: number[],
  rotation = 0,
  color = LIGHT,
) => ({
  id: `item-${++next}`,
  name: kind,
  kind,
  x,
  y,
  rotation,
  width,
  depth,
  height,
  elevation: 0,
  color,
  shape: { kind: 'rect' },
})

const plan = {
  schemaVersion: 8,
  units: 'mm',
  ceilingHeight: 2600,
  wallThickness: 150,
  rooms: [
    room('living', 'Obývací pokoj s kuchyní', [0, 0, 5600, 4200]),
    room('bedroom', 'Ložnice', [5750, 0, 9150, 4200]),
    room('hall', 'Předsíň', [0, 4350, 3000, 6000]),
    room('bath', 'Koupelna', [3150, 4350, 5600, 6000]),
  ],
  walls: [],
  structures: [],
  openings: [
    window_('w1', host('living', 'a'), 900, 1500),
    window_('w2', host('living', 'a'), 3400, 1500),
    window_('w3', host('bedroom', 'a'), 900, 1400),
    door('d1', host('living', 'b'), 3000, 800),
    door('d2', host('hall', 'a'), 1800, 900),
    door('d3', host('hall', 'b'), 400, 700),
    door('d4', host('hall', 'c'), 600, 900),
  ],
  items: [
    // The kitchen along the left wall.
    item('kitchen_tall', [300, 600, 600, 600, 2100], 270),
    item('kitchen_base_60', [300, 1200, 600, 600, 900], 270),
    item('kitchen_sink', [300, 1800, 600, 600, 900], 270),
    item('kitchen_hob', [300, 2400, 600, 600, 900], 270),
    item('kitchen_base_60', [300, 3000, 600, 600, 900], 270),
    item('table', [1950, 1900, 1400, 900, 750], 0, WOOD),
    item('chair', [1600, 1180, 450, 500, 850], 0, WOOD),
    item('chair', [2300, 1180, 450, 500, 850], 0, WOOD),
    item('chair', [1600, 2620, 450, 500, 850], 180, WOOD),
    item('chair', [2300, 2620, 450, 500, 850], 180, WOOD),
    // The living part.
    item('rug', [4300, 2900, 2200, 1500, 10], 0, '#d8cfc2'),
    item('sofa', [4350, 3700, 2200, 950, 820], 180, SAGE),
    item('coffee_table', [4350, 2700, 1100, 600, 420], 0, WOOD),
    item('armchair', [3050, 2700, 800, 800, 800], 90, '#c7b299'),
    item('tv_stand', [4350, 250, 1600, 400, 500], 0, WOOD),
    item('floor_lamp', [5300, 3900, 400, 400, 1600], 0, DARK),
    item('plant', [3300, 400, 500, 500, 1200], 0, '#6f8f5e'),
    // The bedroom.
    item('bed', [8100, 2100, 1800, 2100, 900], 90, '#e7e1d8'),
    item('nightstand', [8950, 950, 500, 400, 500], 90, WOOD),
    item('nightstand', [8950, 3250, 500, 400, 500], 90, WOOD),
    item('wardrobe', [6050, 1200, 2000, 600, 2200], 270, LIGHT),
    item('desk', [7400, 300, 1200, 600, 750], 0, WOOD),
    item('office_chair', [7400, 900, 600, 600, 1000], 180, DARK),
    // The hall and the bathroom.
    item('hall_wardrobe', [300, 5150, 1500, 600, 2200], 270, LIGHT),
    item('shoe_cabinet', [2700, 5150, 1000, 300, 900], 90, WOOD),
    item('bathtub', [4400, 4725, 1700, 750, 550], 0, '#ffffff'),
    item('toilet', [3500, 5650, 400, 650, 800], 180, '#ffffff'),
    item('washing_machine', [4300, 5700, 600, 600, 850], 180, '#ffffff'),
    item('washbasin', [5150, 5775, 600, 450, 850], 180, '#ffffff'),
  ],
  products: [],
}

test.use({
  account: 'signed-in',
  deviceScaleFactor: 2,
  viewport: { width: 1280, height: 860 },
  reducedMotion: 'reduce',
  accountProjects: [{ ...accountProject('guide-3d', '2+kk'), plan }],
})

test('the 2+kk in 3D', async ({ page }) => {
  test.skip(OUT === '', 'GUIDE_3D_OUT names the folder for the picture')
  mkdirSync(OUT, { recursive: true })
  await page.goto('/projects/guide-3d')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('group', { name: 'View' })
    .getByRole('button', { name: '3D' })
    .click()
  const model = page.getByRole('application', { name: '3D view of the plan' })
  await expect(model).toBeVisible()
  // Low walls: the near ones would hide the sofa and the hall.
  await page.getByRole('button', { name: 'Lower the walls' }).click()
  await page.waitForTimeout(2500)
  // The flat only, without the view's buttons and hint at the bottom (an 8:5 frame).
  const box = await model.boundingBox()
  if (!box) throw new Error('no model')
  const width = Math.min(box.width, 820)
  const height = (width * 5) / 8
  await page.screenshot({
    path: `${OUT}/guide-3d.png`,
    clip: {
      x: box.x + (box.width - width) / 2,
      y: box.y + Math.max(0, (box.height - 90 - height) / 2),
      width,
      height,
    },
  })
})
