import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import { WALK_FLAT } from './support/walkFlat'
import { PHONE_FLAT } from './support/phoneFlat'
import { openAdminPage } from './support/admin'
import { answerProducts, productDetail } from './support/catalogueProduct'
import { approvedAccess } from './support/planDrafts'
import { makePlanPng } from './support/png'
import { ROUNDS, startQuiz } from './support/quiz'
import { comesAlive } from './support/visit'
import type { Page, TestInfo } from '@playwright/test'

/**
 * Automated accessibility checks (axe-core) on the main screens: WCAG 2.0, 2.1 and 2.2 at A and AA.
 * A `serious` or `critical` violation fails the test; `moderate` and `minor` ones are attached
 * to the report and listed in `docs/reviews/2026-12-02-a11y.md`, without failing it.
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const BLOCKING = new Set(['serious', 'critical'])

/**
 * Playwright's Firefox crashes the page ("Page crashed") while axe runs on two screens: the
 * editor (on the empty editor, one rule at a time, aria-allowed-attr, aria-conditional-attr,
 * aria-prohibited-attr and nested-interactive crash it) and the signed-in catalogue with its rows
 * and product sheet (2026-12-02: axe-core 4.14.1, Playwright 1.65). Those two tests are skipped
 * in Firefox; the rules judge the DOM, not how an engine draws it, and Chromium and WebKit run
 * them. Every other test runs in Firefox too. Open item in docs/reviews/2026-12-02-a11y.md.
 */
const FIREFOX_CRASH = 'axe crashes the page in Playwright Firefox'

/**
 * The rules that crash Playwright's Firefox on the feedback form's fields (the textarea, the
 * file input, the address, the details, the Send button; 2026-12-03): the same four as on the
 * editor and three more. The rest of `/account` passes them in Firefox, and the form passes them
 * in Chromium and WebKit; Firefox audits the page with every other rule.
 */
const FIREFOX_FORM_CRASH = [
  'aria-allowed-attr',
  'aria-conditional-attr',
  'aria-prohibited-attr',
  'label',
  'label-content-name-mismatch',
  'nested-interactive',
  'target-size',
]

type Result = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number]

/**
 * Waits until nothing on the page is being animated (a row fading in, a button's colour
 * transition): axe would read the colours half-way. Endless animations (a spinner) are left out.
 */
async function settle(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== 'running' ||
          animation.effect?.getComputedTiming().iterations === Infinity,
      ),
  )
}

/** What a list of axe results comes to: rule, impact, how many elements, the first few of them. */
function summaryOf(results: Result[]) {
  return results.map((result) => ({
    id: result.id,
    impact: result.impact,
    count: result.nodes.length,
    help: result.help,
    targets: result.nodes.slice(0, 5).map((node) => node.target.join(' ')),
  }))
}

/**
 * Runs axe on the page once it is still and fails on serious or critical violations. Everything
 * it found, and what it could not judge (`incomplete`: text over the canvas or a picture), is
 * attached to the report.
 */
async function audit(
  page: Page,
  testInfo: TestInfo,
  label: string,
  skipRules: string[] = [],
) {
  await settle(page)
  const results = await new AxeBuilder({ page })
    .withTags(TAGS)
    .disableRules(skipRules)
    .analyze()
  const violations = summaryOf(results.violations)
  await testInfo.attach(`axe: ${label}`, {
    body: JSON.stringify(
      { violations, incomplete: summaryOf(results.incomplete) },
      null,
      2,
    ),
    contentType: 'application/json',
  })
  if (violations.length > 0)
    console.log(`[axe] ${label}\n${JSON.stringify(violations, null, 2)}`)
  const blocking = violations.filter((violation) =>
    BLOCKING.has(violation.impact ?? ''),
  )
  expect(blocking, `serious or critical violations on ${label}`).toEqual([])
}

/** A catalogue card as `/api/catalogue` sends it. */
function card(id: string, name: string, oldPrice: number | null = null) {
  const url = `https://www.bonami.cz/p/${id}`
  return {
    id: `bonami-cz:${id}`,
    name,
    shop: 'bonami-cz',
    url,
    imageUrl: null,
    price: 1899000,
    oldPrice,
    currency: 'CZK',
    available: true,
    kind: 'sofa',
    width: 2180,
    depth: 920,
    height: 840,
    unknownSides: [],
    tier: null,
    variantCount: 1,
    matchesStyle: false,
    affiliateUrl: `https://partner.example/?url=${encodeURIComponent(url)}`,
  }
}

const SOFAS = [
  card('arlo', 'Arlo 3-seat sofa', 2449000),
  card('malmo', 'Malmö sofa'),
]

async function answerCatalogue(page: Page) {
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: SOFAS, nextCursor: null },
    }),
  )
}

test.describe('signed out', () => {
  test('the home page in English', async ({ page }, testInfo) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Start with your style' }),
    ).toBeVisible()
    await audit(page, testInfo, 'home /')
  })

  test('the home page on step 4, its sofa moved (H2)', async ({
    page,
  }, testInfo) => {
    await page.goto('/')
    // The page comes as a file: a click before React has taken it over picks no step.
    await comesAlive(page)
    await page.getByRole('button', { name: /Furniture, to size/ }).click()
    const sofa = page.getByRole('button', { name: /^Sofa, 200 cm wide/ })
    await sofa.focus()
    for (const key of [
      'Shift+ArrowLeft',
      'Shift+ArrowLeft',
      'Shift+ArrowDown',
      'Shift+ArrowDown',
    ])
      await page.keyboard.press(key)
    await expect(sofa).toHaveAccessibleDescription('Does not fit here')
    await audit(page, testInfo, 'home / step 4')
  })

  test('the home page in Czech', async ({ page }, testInfo) => {
    await page.goto('/cs')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
    await audit(page, testInfo, 'home /cs')
  })

  test('the catalogue invites to sign in', async ({ page }, testInfo) => {
    await page.goto('/catalog')
    await expect(
      page.getByRole('main').getByRole('link', { name: /Sign in/ }),
    ).toBeVisible()
    await audit(page, testInfo, '/catalog (guest)')
  })

  test('the projects page welcomes', async ({ page }, testInfo) => {
    await page.goto('/projects')
    await expect(
      page.getByRole('link', { name: 'Create account' }).first(),
    ).toBeVisible()
    await audit(page, testInfo, '/projects (signed out)')
  })

  test('the account page: creating an account', async ({
    page,
    browserName,
  }, testInfo) => {
    await page.goto('/account?mode=sign-up')
    // The sign-up form (the page also holds the feedback form).
    const form = page
      .locator('form')
      .filter({ has: page.locator('a[href="/terms"]') })
    await expect(form.locator('button[type="submit"]')).toHaveText(
      'Create account',
    )
    await expect(
      form.getByRole('link', { name: /^Terms of use/ }),
    ).toBeVisible()
    await audit(
      page,
      testInfo,
      '/account?mode=sign-up',
      browserName === 'firefox' ? FIREFOX_FORM_CRASH : [],
    )
  })

  test('the privacy policy', async ({ page }, testInfo) => {
    await page.goto('/privacy')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await audit(page, testInfo, '/privacy')
  })

  test('the guide to a floor plan, its first step with an error', async ({
    page,
    browserName,
  }, testInfo) => {
    const without = browserName === 'firefox' ? FIREFOX_FORM_CRASH : []
    await page.goto('/cs/pudorys-bytu-online')
    await comesAlive(page)
    await audit(page, testInfo, '/cs/pudorys-bytu-online', without)
    await page.getByLabel('Plocha v m²').fill('5')
    await audit(page, testInfo, '/cs/pudorys-bytu-online, an error', without)
    await page
      .locator('details')
      .evaluateAll((all) => all.forEach((one) => one.setAttribute('open', '')))
    await audit(page, testInfo, '/cs/pudorys-bytu-online, unfolded', without)
  })

  test('the guide to what fits, folded and unfolded', async ({
    page,
  }, testInfo) => {
    await page.goto('/cs/vejde-se-nabytek')
    await comesAlive(page)
    await audit(page, testInfo, '/cs/vejde-se-nabytek')
    await page
      .locator('details')
      .evaluateAll((all) => all.forEach((one) => one.setAttribute('open', '')))
    await audit(page, testInfo, '/cs/vejde-se-nabytek, unfolded')
  })

  test('the interior design guide, folded and unfolded', async ({
    page,
  }, testInfo) => {
    await page.goto('/cs/navrh-interieru-online')
    await comesAlive(page)
    await audit(page, testInfo, '/cs/navrh-interieru-online')
    await page
      .locator('details')
      .evaluateAll((all) => all.forEach((one) => one.setAttribute('open', '')))
    await audit(page, testInfo, '/cs/navrh-interieru-online, unfolded')
  })

  // Signed out: the sign-in forms and the feedback section; signed in, below.
  test('the account page with the feedback form', async ({
    page,
    browserName,
  }, testInfo) => {
    await page.goto('/account')
    const section = page.getByRole('region', { name: "Tell us what's missing" })
    await expect(section.getByRole('button', { name: 'Send' })).toBeVisible()
    await audit(
      page,
      testInfo,
      '/account (sign-in and feedback section)',
      browserName === 'firefox' ? FIREFOX_FORM_CRASH : [],
    )
  })

  test('the style quiz: the start, one round and a photo shown larger', async ({
    page,
  }, testInfo) => {
    await page.goto('/style')
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()
    await audit(page, testInfo, '/style (start)')

    await startQuiz(page)
    await page.getByRole('checkbox').first().check()
    await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled()
    await audit(page, testInfo, '/style (round 1, one photo picked)')

    // A photo shown larger by its magnifier (mobile audit, finding 5).
    await page
      .getByRole('button', { name: /^Show larger: / })
      .first()
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await audit(page, testInfo, '/style (a photo shown larger)')
  })

  test('the style quiz: colours, materials and the result', async ({
    page,
  }, testInfo) => {
    await startQuiz(page)
    const none = page.getByRole('button', { name: 'None of these' })
    for (let round = 1; round <= ROUNDS; round++) {
      await expect(page.getByRole('status')).toContainText(`Round ${round} of`)
      await none.click()
    }
    await page.getByRole('checkbox', { name: 'Dark' }).check()
    await audit(page, testInfo, '/style (colours, one picked)')
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('checkbox', { name: 'stone' }).check()
    await audit(page, testInfo, '/style (materials, one picked)')
    await page.getByRole('button', { name: 'See my style' }).click()
    await expect(page.getByText('You picked too few photos')).toBeVisible()
    await audit(page, testInfo, '/style (the result, no style told)')
    await page.getByRole('button', { name: 'More: Modern' }).click()
    await expect(
      page.getByRole('list', { name: 'Leading styles' }),
    ).toBeVisible()
    await audit(page, testInfo, '/style (the result, corrected)')
  })
})

test.describe('signed in', () => {
  test.use({ account: 'signed-in' })

  test('the catalogue page and a product', async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(browserName === 'firefox', FIREFOX_CRASH)
    await answerCatalogue(page)
    await answerProducts(page, {
      [SOFAS[0].id]: {
        product: productDetail(SOFAS[0]),
        variants: [{ ...SOFAS[0], colour: null }],
      },
    })
    await page.goto('/catalog')
    await expect(
      page.getByRole('heading', { name: 'Sofa', level: 1 }),
    ).toBeVisible()
    await expect(page.getByTestId('catalog-row')).toHaveCount(2)
    await audit(page, testInfo, '/catalog (signed in)')

    await page.getByTestId('catalog-row').getByText(SOFAS[0].name).click()
    const sheet = page.getByRole('dialog', { name: 'Product' })
    await expect(
      sheet.getByText('Solid frame, removable covers.'),
    ).toBeVisible()
    await audit(page, testInfo, '/catalog (product sheet)')
  })

  // The red "Delete account" and its focus ring, on the canvas (docs/reviews/2026-12-02-a11y.md).
  test('the account page signed in, "Delete account" focused', async ({
    page,
    browserName,
  }, testInfo) => {
    await page.goto('/account')
    const remove = page.getByRole('button', { name: 'Delete my account' })
    await expect(remove).toBeVisible()
    await audit(
      page,
      testInfo,
      '/account (signed in)',
      browserName === 'firefox' ? FIREFOX_FORM_CRASH : [],
    )
    await remove.focus()
    await audit(
      page,
      testInfo,
      '/account (signed in, "Delete account" focused)',
      browserName === 'firefox' ? FIREFOX_FORM_CRASH : [],
    )
  })

  // The default signed-in audit above has the section's request form; this is its status.
  test('the account page, "Plan from a picture" approved', async ({
    page,
    aiAccess,
    browserName,
  }, testInfo) => {
    aiAccess.access = {
      state: 'approved',
      granted: 5,
      used: 2,
      requestedAt: '2026-12-06T10:00:00.000Z',
    }
    await page.goto('/account')
    await expect(page.getByText('Attempts left: 3 of 5.')).toBeVisible()
    await audit(
      page,
      testInfo,
      '/account (Plan from a picture, approved)',
      browserName === 'firefox' ? FIREFOX_FORM_CRASH : [],
    )
  })

  test('the projects page with no project', async ({ page }, testInfo) => {
    await page.goto('/projects')
    await expect(page.getByText('Getting started').first()).toBeVisible()
    await audit(page, testInfo, '/projects (signed in)')
  })

  test.describe('Plan from a picture', () => {
    test.beforeEach(({ planDrafts, aiAccess }) => {
      planDrafts.enabled = true
      aiAccess.access = approvedAccess()
    })
    // The page has a form (the project's name, the length): Firefox crashes as on /account.
    const skip = (browserName: string) =>
      browserName === 'firefox' ? FIREFOX_FORM_CRASH : []
    const choose = (page: Page) =>
      page.getByTestId('picture-file-input').setInputFiles({
        name: 'plan.png',
        mimeType: 'image/png',
        buffer: makePlanPng(600, 400),
      })

    test('the start and the prepared picture', async ({
      page,
      browserName,
    }, testInfo) => {
      await page.goto('/projects/new')
      await expect(page.getByText('Attempts left: 3 of 3')).toBeVisible()
      await audit(page, testInfo, '/projects/new (start)', skip(browserName))
      await choose(page)
      await expect(
        page.getByRole('heading', { name: 'Prepare the picture' }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Crop' }).click()
      await audit(
        page,
        testInfo,
        '/projects/new (prepare, crop)',
        skip(browserName),
      )
    })

    test('the size of the flat, with an error and with the outline', async ({
      page,
      browserName,
    }, testInfo) => {
      await page.goto('/projects/new?start=size')
      await page.getByRole('button', { name: 'Continue to the plan' }).click()
      await expect(page.getByRole('alert')).toBeVisible()
      await audit(page, testInfo, '/projects/new (size)', skip(browserName))
      await page.getByRole('textbox', { name: 'Area' }).fill('54')
      await page.getByRole('button', { name: 'Continue to the plan' }).click()
      await expect(page.getByTestId('divide-guide')).toBeVisible()
      await audit(
        page,
        testInfo,
        'the editor (divide it with walls)',
        skip(browserName),
      )
    })

    test('the tour of the editor', async ({ page, browserName }, testInfo) => {
      await page.route('**/api/account/getting-started', (route) =>
        route.fulfill({
          json: {
            status: 'ok',
            dismissed: false,
            choseFromCatalogue: false,
            tourSeen: false,
          },
        }),
      )
      await page.goto('/editor')
      await expect(page.getByTestId('editor-tour')).toBeVisible()
      await audit(page, testInfo, 'the editor (the tour)', skip(browserName))
    })

    test('reading, and the draft to check', async ({
      page,
      planDrafts,
      browserName,
    }, testInfo) => {
      planDrafts.outcome = 'plan-without-scale'
      await page.goto('/projects/new')
      await choose(page)
      await page.getByRole('button', { name: 'Read the plan' }).click()
      await expect(
        page.getByRole('heading', { name: 'Reading your plan' }),
      ).toBeVisible()
      await audit(page, testInfo, '/projects/new (reading)', skip(browserName))
      await expect(
        page.getByRole('region', { name: 'Set the scale' }),
      ).toBeVisible({ timeout: 15_000 })
      await page
        .getByRole('button', { name: 'Place a line to move with the keyboard' })
        .click()
      await audit(
        page,
        testInfo,
        '/projects/new (check, set the scale)',
        skip(browserName),
      )
    })

    test('the draft with doors to turn', async ({
      page,
      planDrafts,
      browserName,
    }, testInfo) => {
      planDrafts.outcome = 'plan-with-doors'
      await page.goto('/projects/new')
      await choose(page)
      await page.getByRole('button', { name: 'Read the plan' }).click()
      await expect(
        page.getByRole('button', { name: /^Turn the door/ }),
      ).toHaveCount(2, { timeout: 15_000 })
      await audit(
        page,
        testInfo,
        '/projects/new (check, doors)',
        skip(browserName),
      )
    })
  })

  test('the feedback dialog', async ({ page }, testInfo) => {
    await page.goto('/style')
    await page.getByRole('button', { name: "Tell us what's missing" }).click()
    const dialog = page.getByRole('dialog', { name: "Tell us what's missing" })
    await dialog
      .getByRole('radio', { name: 'No products or shops from my country' })
      .check()
    await expect(
      dialog.getByRole('combobox', { name: /Your country/ }),
    ).toHaveValue('PL')
    await audit(page, testInfo, 'feedback dialog (topic country)')
  })

  test('the editor with a room and an item selected', async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(browserName === 'firefox', FIREFOX_CRASH)
    await page.goto('/editor')
    const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
    await expect(page.locator('canvas').first()).toBeVisible()
    const box = await canvas.boundingBox()
    if (!box) throw new Error('canvas has no size')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await audit(page, testInfo, '/editor (empty)')

    await page.getByRole('button', { name: 'Room', exact: true }).click()
    await page.mouse.move(x - 200, y - 150)
    await page.mouse.down()
    await page.mouse.move(x + 200, y + 150, { steps: 5 })
    await page.mouse.up()
    await expect(
      page.getByRole('region', { name: 'Room', exact: true }),
    ).toBeVisible()
    await audit(page, testInfo, '/editor (room selected)')

    await page
      .getByRole('tabpanel', { name: 'Furniture', exact: true })
      .getByRole('button', { name: 'Sofa', exact: true })
      .click()
    await expect(
      page.getByRole('region', { name: 'Item', exact: true }),
    ).toBeVisible()
    await audit(page, testInfo, '/editor (item selected)')

    await showLeftTab(page, 'Project')
    await audit(page, testInfo, '/editor (project tab)')

    await page.getByRole('button', { name: 'Export', exact: true }).click()
    await expect(
      page.getByRole('menuitem', { name: 'Plan as PDF' }),
    ).toBeVisible()
    await audit(page, testInfo, '/editor (the export menu)')
  })

  test.describe('the project on a phone', () => {
    // The phone's layout in a desktop browser: a phone's width (answer 1 of the mobile plan).
    test.use({
      accountProjects: [PHONE_FLAT],
      viewport: { width: 390, height: 844 },
    })

    test('the plan, the line and an item sheet', async ({
      page,
      browserName,
    }, testInfo) => {
      test.skip(browserName === 'firefox', FIREFOX_CRASH)
      await page.goto(`/projects/${PHONE_FLAT.id}`)
      await expect(page.locator('canvas').first()).toBeVisible()
      await expect(page.getByTestId('phone-line')).toBeVisible()
      await audit(page, testInfo, '/projects/<id> on a phone')

      const canvas = page.getByTestId('editor-canvas')
      const view = (await canvas.getAttribute('data-view')) ?? ''
      const [scale, offsetX, offsetY] = view.split(',').map(Number)
      const box = await canvas.boundingBox()
      if (!box) throw new Error('canvas has no size')
      // The sofa, with a click: a desktop browser has no touch screen.
      await page.mouse.click(
        box.x + offsetX + 2500 * scale,
        box.y + offsetY + 3450 * scale,
      )
      await expect(page.getByTestId('item-sheet')).toBeVisible()
      await audit(page, testInfo, '/projects/<id> on a phone (item sheet)')
      await page.getByTestId('item-sheet-move').click()
      await audit(page, testInfo, '/projects/<id> on a phone (move)')
    })
  })

  test.describe('the walk', () => {
    test.use({ accountProjects: [WALK_FLAT] })

    test('the 3D view while walking', async ({
      page,
      browserName,
    }, testInfo) => {
      // No WebGL for headless Firefox on the CI runner (e2e/view3d.spec.ts).
      test.skip(
        browserName === 'firefox' && Boolean(process.env.CI),
        'no WebGL for headless Firefox on the CI runner',
      )
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(`/projects/${WALK_FLAT.id}`)
      await expect(page.locator('canvas').first()).toBeVisible()
      await page
        .getByRole('group', { name: 'View' })
        .getByRole('button', { name: '3D' })
        .click()
      const model = page.getByRole('application', {
        name: '3D view of the plan',
      })
      await page.getByRole('button', { name: 'Walk' }).click()
      await expect(model).toHaveAttribute('data-walk-room', 'Hall')
      await audit(page, testInfo, '/editor 3D (walking)')
    })
  })
})

test.describe('the owner', () => {
  test.use({ account: 'signed-in', admin: 'owner' })

  test('the feedback list and the funnel', async ({ page }, testInfo) => {
    await openAdminPage(page)
    await expect(
      page.getByRole('heading', { name: 'Funnel by week' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Mark done' }).first(),
    ).toBeVisible()
    await audit(page, testInfo, '/admin/feedback (owner)')
    await page.setViewportSize({ width: 390, height: 844 })
    await audit(page, testInfo, '/admin/feedback (owner, phone)')
  })

  test('the access requests for Plan from a picture', async ({
    page,
  }, testInfo) => {
    await openAdminPage(page, {
      path: '/admin/ai-requests',
      search: { state: 'all' },
    })
    await expect(
      page.getByRole('button', { name: 'Approve' }).first(),
    ).toBeVisible()
    await audit(page, testInfo, '/admin/ai-requests (owner)')
    await page.setViewportSize({ width: 390, height: 844 })
    await audit(page, testInfo, '/admin/ai-requests (owner, phone)')
  })
})
