// The mobile layout audit (docs/reviews/2026-12-12-mobile-audit.md): every public and app screen
// at phone widths (360, 375, 390, 430) and a tablet (768), Chromium with mobile emulation; WebKit
// (iPhone 14) at 390 only. Screenshots go to docs/reviews/2026-12-12-mobile-audit/, and every
// screen's measurements (horizontal overflow, small touch targets, inputs under 16 px, fixed
// bars) to MOBILE_METRICS (a JSON-lines file; default in the system's temp folder). With
// MOBILE_SHOTS_OUT=<folder>/ the screenshots go there instead.
//   pnpm build && E2E_PORT=3141 CI=1 pnpm exec playwright test -c scripts/screenshots/mobile.config.ts
import { appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '../../e2e/fixtures'
import { accountProject, emptyPlan } from '../../e2e/support/accountProjects'
import {
  answerProducts,
  productDetail,
} from '../../e2e/support/catalogueProduct'
import { approvedAccess } from '../../e2e/support/planDrafts'
import { makePlanPng } from '../../e2e/support/png'
import type { Page } from '@playwright/test'

// MOBILE_SHOTS_OUT: another folder (a trial run that is not to be committed).
const OUT = process.env.MOBILE_SHOTS_OUT
  ? `${process.env.MOBILE_SHOTS_OUT.replace(/\/$/, '')}/`
  : fileURLToPath(
      new URL('../../docs/reviews/2026-12-12-mobile-audit/', import.meta.url),
    )
const METRICS =
  process.env.MOBILE_METRICS ?? join(tmpdir(), 'moveinly-mobile-metrics.jsonl')

const SIZES = [
  { width: 360, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
] as const

// ---------------------------------------------------------------------------------------------
// Data

const point = (id: string, x: number, y: number) => ({ id, x, y })
const item = (
  id: string,
  kind: string,
  name: string,
  [x, y, width, depth, height]: number[],
  extra: Record<string, unknown> = {},
) => ({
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
})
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

/** A furnished two-room flat: a living room 5 × 4 m and a bedroom 3.5 × 4 m. */
const FLAT = {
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
const SECOND = accountProject(
  '6c1d2e3f-4051-4b6c-9d7e-8f9a0b1c2d3e',
  'Mum’s new-build in Brno-Královo Pole',
  60 * 26,
)

function card(
  id: string,
  name: string,
  kind: string,
  [width, depth, height]: [number, number | null, number],
  oldPrice: number | null = null,
) {
  const url = `https://www.bonami.cz/p/${id}`
  return {
    id: `bonami-cz:${id}`,
    name,
    shop: 'bonami-cz',
    url,
    imageUrl: `https://1.bonami.cz/e2e/${id}.png`,
    price: 1899000,
    oldPrice,
    currency: 'CZK',
    available: true,
    kind,
    width,
    depth,
    height,
    unknownSides: depth === null ? ['depth'] : [],
    tier: null,
    variantCount: 3,
    matchesStyle: false,
    affiliateUrl: url,
  }
}
const CARDS = [
  card(
    'arlo',
    'Arlo 3-seat sofa in boucle, light grey',
    'sofa',
    [2180, 920, 840],
    2449000,
  ),
  card('malmo', 'Malmö sofa bed', 'sofa', [2100, null, 900]),
  card(
    'oslo',
    'Oslo velvet sofa with long name for wrapping',
    'sofa',
    [1900, 880, 820],
  ),
  card('bern', 'Bern 2-seat sofa', 'sofa', [1600, 850, 800], 1999000),
  card('lund', 'Lund corner sofa', 'sofa', [2600, 1600, 850]),
  card('gent', 'Gent sofa', 'sofa', [2000, 900, 780]),
]

async function answerCatalogue(page: Page) {
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: CARDS, nextCursor: null },
    }),
  )
  await answerProducts(page, {
    [CARDS[0].id]: {
      product: productDetail(CARDS[0], 'světle šedá'),
      variants: [
        { ...CARDS[0], colour: 'světle šedá' },
        { ...CARDS[0], id: 'bonami-cz:arlo-2', colour: 'tmavě zelená' },
        { ...CARDS[0], id: 'bonami-cz:arlo-3', colour: 'béžová' },
      ],
    },
  })
}

// ---------------------------------------------------------------------------------------------
// Measuring and shooting

interface Metrics {
  overflowX: number
  wider: string[]
  smallTargets: string[]
  smallInputs: string[]
  fixed: string[]
}

/**
 * What the page shows now that a phone person would feel. `vw` is the device's width: with mobile
 * emulation a page wider than it widens the layout viewport (`innerWidth`) and is shown zoomed
 * out, so `innerWidth` alone would hide the overflow.
 */
function measure(page: Page, deviceWidth: number): Promise<Metrics> {
  return page.evaluate((vw) => {
    const label = (el: Element) => {
      const text =
        el.getAttribute('aria-label') ??
        (el instanceof HTMLElement ? el.innerText : el.textContent)
          .trim()
          .split('\n')[0]
      const tag = el.tagName.toLowerCase()
      const role = el.getAttribute('role')
      return `${tag}${role ? `[${role}]` : ''} "${text.slice(0, 40)}"`
    }
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const style = getComputedStyle(el)
      if (style.visibility === 'hidden' || style.display === 'none')
        return false
      if (el.closest('[inert],[aria-hidden="true"]')) return false
      return true
    }
    // Elements that reach past the right edge while starting inside it (only the outermost of
    // a chain): `scrolls` inside a sideways scroller, `cut` inside a box that clips, else `page`.
    const wider: string[] = []
    for (const el of document.body.querySelectorAll('*')) {
      if (!visible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.right <= vw + 1 || r.left >= vw) continue
      const parent = el.parentElement
      if (parent && parent.getBoundingClientRect().right > vw + 1) continue
      let how = 'page'
      for (let a = el.parentElement; a; a = a.parentElement) {
        const ox = getComputedStyle(a).overflowX
        if (ox === 'auto' || ox === 'scroll') {
          how = 'scrolls'
          break
        }
        if (ox === 'hidden' || ox === 'clip') {
          how = `cut by ${a.tagName.toLowerCase()}`
          break
        }
      }
      wider.push(`${how}: ${label(el)} right=${Math.round(r.right)}`)
      if (wider.length > 8) break
    }
    const interactive = document.querySelectorAll(
      'a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[role=link],[role=option],summary',
    )
    const smallTargets: string[] = []
    for (const el of interactive) {
      if (!visible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.bottom < 0 || r.top > window.innerHeight * 3) continue
      const type = (el as HTMLInputElement).type
      if (el.tagName === 'INPUT' && (type === 'checkbox' || type === 'radio')) {
        // a native box inside a label: the label is the target
        if (el.closest('label')) continue
      }
      if (r.width < 44 || r.height < 44)
        smallTargets.push(
          `${label(el)} ${Math.round(r.width)}x${Math.round(r.height)}`,
        )
    }
    const smallInputs: string[] = []
    for (const el of document.querySelectorAll('input,select,textarea')) {
      if (!visible(el)) continue
      const type = (el as HTMLInputElement).type
      if (['checkbox', 'radio', 'range', 'file', 'hidden'].includes(type))
        continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      if (size < 16)
        smallInputs.push(
          `${label(el)} name=${el.getAttribute('name') ?? el.id} ${size}px`,
        )
    }
    const fixed: string[] = []
    for (const el of document.body.querySelectorAll('*')) {
      const position = getComputedStyle(el).position
      if (position !== 'fixed' && position !== 'sticky') continue
      if (!visible(el)) continue
      const r = el.getBoundingClientRect()
      fixed.push(
        `${position} ${label(el)} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`,
      )
    }
    return {
      overflowX:
        Math.max(document.documentElement.scrollWidth, window.innerWidth) - vw,
      wider,
      smallTargets,
      smallInputs,
      fixed,
    }
  }, deviceWidth)
}

const browserOf = (page: Page) =>
  page.context().browser()?.browserType().name() ?? '?'

/** Measures the screen, writes a line of metrics and a screenshot `<name>-<width>[-webkit].png`. */
async function shoot(page: Page, name: string, fullPage = false) {
  await page.waitForTimeout(500)
  const width = page.viewportSize()?.width ?? 0
  const browser = browserOf(page)
  const file = `${name}-${width}${browser === 'webkit' ? '-webkit' : ''}.png`
  const metrics = await measure(page, width)
  appendFileSync(
    METRICS,
    JSON.stringify({
      name,
      width,
      browser,
      url: page.url(),
      file,
      ...metrics,
    }) + '\n',
  )
  await page.screenshot({ path: OUT + file, fullPage, scale: 'css' })
}

/** The furnished flat open in the editor. */
async function openFlat(page: Page) {
  await page.goto(`/projects/${FLAT.id}`)
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(800)
}

// ---------------------------------------------------------------------------------------------
// The screens, at every width

for (const size of SIZES) {
  test.describe(`${size.width}`, () => {
    test.use({ viewport: size, isMobile: true, hasTouch: true })
    test.skip(
      ({ browserName }) => browserName === 'webkit' && size.width !== 390,
      'WebKit only at 390',
    )

    test.describe('signed out', () => {
      test('home', async ({ page }) => {
        await page.goto('/')
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await shoot(page, 'home-top')
        await shoot(page, 'home-full', true)
        // A step picked on the stage (the sofa that fits).
        const next = page.getByRole('button', {
          name: /Next step|Start with step 1/,
        })
        if (await next.first().isVisible()) {
          await next.first().click()
          for (let step = 1; step < 4; step++)
            await page.getByRole('button', { name: 'Next step' }).click()
          await page
            .getByRole('button', { name: 'Next step' })
            .scrollIntoViewIfNeeded()
          await shoot(page, 'home-step4')
          await shoot(page, 'home-step4-full', true)
        }
      })

      test('home cs', async ({ page }) => {
        test.skip(size.width !== 360, 'cs at 360 only')
        await page.goto('/cs')
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await shoot(page, 'home-cs-full', true)
      })

      test('account sign-in and sign-up', async ({ page }) => {
        await page.goto('/account')
        await expect(
          page.getByRole('button', { name: 'Sign in' }).first(),
        ).toBeVisible()
        await shoot(page, 'account-signin', true)
        await page.goto('/account?mode=sign-up')
        await expect(
          page.getByRole('button', { name: 'Create account' }).first(),
        ).toBeVisible()
        await shoot(page, 'account-signup', true)
      })

      test('style quiz', async ({ page }) => {
        await page.goto('/style')
        await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()
        await shoot(page, 'style-start', true)
        await page.getByRole('button', { name: 'Start' }).click()
        await expect(page.getByRole('status')).toContainText('Round 1 of 8')
        await page.waitForTimeout(800)
        await shoot(page, 'style-round1')
        await shoot(page, 'style-round1-full', true)
      })

      test('projects welcome (signed out)', async ({ page }) => {
        await page.goto('/projects')
        await page.waitForTimeout(1000)
        await shoot(page, 'projects-signedout', true)
      })
    })

    test.describe('signed in', () => {
      test.use({ account: 'signed-in' })

      test('account', async ({ page }) => {
        await page.goto('/account')
        await expect(page.getByText('ann@example.com').first()).toBeVisible()
        await page.waitForTimeout(800)
        await shoot(page, 'account-signedin', true)
      })

      test('projects empty', async ({ page }) => {
        await page.goto('/projects')
        await expect(page.getByRole('main')).toBeVisible()
        await page.waitForTimeout(1500)
        await shoot(page, 'projects-empty', true)
      })

      test.describe('with projects', () => {
        // A pair would read as [value, options]: wrapped.
        test.use({ accountProjects: [[FLAT, SECOND], { scope: 'test' }] })

        test('projects list', async ({ page }) => {
          await page.goto('/projects')
          await expect(page.getByText('Karlín flat').first()).toBeVisible()
          await page.waitForTimeout(800)
          await shoot(page, 'projects-list')
          await shoot(page, 'projects-list-full', true)
        })

        test('editor 2D', async ({ page }) => {
          await openFlat(page)
          await shoot(page, 'editor-open')
          // Select the sofa from the project tab's list (a tap on the canvas is a guess).
          await page.keyboard.press('Escape')
          const sofa = page.getByRole('button', { name: /^Sofa/ }).first()
          if (!(await sofa.isVisible())) {
            const showProject = page.getByRole('tab', { name: 'Project' })
            if (await showProject.isVisible()) await showProject.click()
            else {
              const show = page.getByRole('button', {
                name: /^Show (project|furniture)$/,
              })
              if (await show.first().isVisible()) {
                await show.first().click()
                await page.getByRole('tab', { name: 'Project' }).click()
              }
            }
          }
          await shoot(page, 'editor-project-tab')
          await page.getByRole('button', { name: /^Sofa/ }).first().click()
          await page.waitForTimeout(500)
          await shoot(page, 'editor-selected')
          const showPanel = page.getByRole('button', { name: 'Show panel' })
          if (await showPanel.isVisible()) {
            await showPanel.click()
            await shoot(page, 'editor-panel')
          }
          // The context menu by its key (a long press is a touch gesture Playwright cannot hold).
          await page
            .locator('#editor-canvas')
            .focus()
            .catch(() => undefined)
          await page.keyboard.press('Shift+F10')
          await page.waitForTimeout(500)
          await shoot(page, 'editor-menu')
        })

        test('editor dialogs', async ({ page }) => {
          await answerCatalogue(page)
          await openFlat(page)
          // The furniture catalogue of the left panel.
          const showFurniture = page.getByRole('button', {
            name: 'Show furniture',
          })
          if (await showFurniture.isVisible()) await showFurniture.click()
          await page.waitForTimeout(400)
          await shoot(page, 'editor-furniture-tab')
          // The shopping list from the header.
          await page
            .getByRole('button', { name: /^Shopping list/ })
            .first()
            .click()
          await expect(page.getByRole('dialog')).toBeVisible()
          await page.waitForTimeout(500)
          await shoot(page, 'editor-shopping-list')
          await page.keyboard.press('Escape')
          // "Find in catalogue" for the sofa.
          await page.getByRole('tab', { name: 'Project' }).click()
          await page.getByRole('button', { name: /^Sofa/ }).first().click()
          const showPanel = page.getByRole('button', { name: 'Show panel' })
          if (await showPanel.isVisible()) await showPanel.click()
          await page
            .getByRole('region', { name: 'Item' })
            .getByRole('button', { name: /Find .*in the catalogue/ })
            .click()
          await expect(
            page.getByRole('dialog', { name: 'Find in catalogue' }),
          ).toBeVisible()
          await page.waitForTimeout(1000)
          await shoot(page, 'editor-finder')
        })

        test('editor tap on the canvas', async ({ page }) => {
          await openFlat(page)
          const canvas = page.locator('#editor-canvas')
          const box = await canvas.boundingBox()
          if (!box) throw new Error('no canvas')
          await page.touchscreen.tap(
            box.x + box.width / 2,
            box.y + box.height / 2,
          )
          await page.waitForTimeout(600)
          await shoot(page, 'editor-tap')
        })

        test('editor 3D and walk', async ({ page }) => {
          await openFlat(page)
          await page
            .getByRole('group', { name: 'View' })
            .getByRole('button', { name: '3D' })
            .click()
          const model = page.getByRole('application', {
            name: '3D view of the plan',
          })
          await expect(model.locator('canvas')).toBeVisible({ timeout: 20_000 })
          await page.waitForTimeout(1500)
          await shoot(page, 'editor-3d')
          const walk = page
            .getByRole('group', { name: '3D view controls' })
            .getByRole('button', { name: 'Walk' })
          await expect(walk).toBeVisible({ timeout: 10_000 })
          await walk.click()
          await page.waitForTimeout(1500)
          await shoot(page, 'editor-walk')
        })
      })

      test('catalogue', async ({ page }) => {
        await answerCatalogue(page)
        await page.goto('/catalog')
        await expect(page.getByText('Arlo 3-seat sofa').first()).toBeVisible()
        await page.waitForTimeout(800)
        await shoot(page, 'catalog-list')
        const filters = page.getByRole('button', { name: 'Kinds and filters' })
        if (await filters.isVisible()) {
          await filters.click()
          await page.waitForTimeout(500)
          await shoot(page, 'catalog-filters')
          await page.keyboard.press('Escape')
        }
        await page.getByText('Arlo 3-seat sofa').first().click()
        await expect(page.getByRole('dialog')).toBeVisible()
        await page.waitForTimeout(1000)
        await shoot(page, 'catalog-product')
      })

      test.describe('plan from a picture', () => {
        test.beforeEach(({ planDrafts, aiAccess }) => {
          planDrafts.enabled = true
          aiAccess.access = approvedAccess()
        })

        test('steps', async ({ page, planDrafts }) => {
          planDrafts.pollsBeforeDone = 10_000
          await page.goto('/projects/new')
          await expect(
            page.getByRole('heading', { name: 'How do you want to start?' }),
          ).toBeVisible()
          await page.waitForTimeout(500)
          await shoot(page, 'new-start', true)
          await page.getByTestId('picture-file-input').setInputFiles({
            name: 'plan.png',
            mimeType: 'image/png',
            buffer: makePlanPng(600, 400),
          })
          await expect(
            page.getByRole('heading', { name: 'Prepare the picture' }),
          ).toBeVisible()
          await page.waitForTimeout(800)
          await shoot(page, 'new-prepare', true)
          await page.getByRole('button', { name: 'Read the plan' }).click()
          await expect(
            page.getByRole('heading', { name: 'Reading your plan' }),
          ).toBeVisible()
          await page.waitForTimeout(800)
          await shoot(page, 'new-reading', true)
        })

        test('check', async ({ page }) => {
          await page.goto('/projects/new')
          await page.getByTestId('picture-file-input').setInputFiles({
            name: 'plan.png',
            mimeType: 'image/png',
            buffer: makePlanPng(600, 400),
          })
          await page.getByRole('button', { name: 'Read the plan' }).click()
          await expect(
            page.getByRole('heading', { name: 'Here is the draft' }),
          ).toBeVisible({ timeout: 20_000 })
          await page.waitForTimeout(800)
          await shoot(page, 'new-check')
          await shoot(page, 'new-check-full', true)
        })
      })
    })
  })
}
