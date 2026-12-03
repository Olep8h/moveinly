import { expect, test } from './fixtures'
import {
  accountProject,
  answer,
  projectsRequestOf,
} from './support/accountProjects'
import type { Page } from '@playwright/test'

/**
 * A list of the account's projects is known only once the account has answered: until then a
 * page shows that it is loading, never "no projects" (and never makes a first project); an
 * account that cannot be asked gives an error with "Try again".
 */

test.use({ account: 'signed-in' })

const KARLIN = accountProject('7d1f0a52-3c1b-4d8e-9a55-0b6f1c2d3e4f', 'Karlín')

/** Holds the account's answer to "list" until `release` is called. */
async function holdAccountList(page: Page) {
  let release: () => void = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/_serverFn/**', async (route) => {
    if (projectsRequestOf(route.request())?.action === 'list') await released
    await route.fallback()
  })
  return release
}

/** Makes the account unreachable until `reach` is called. */
async function cutAccountOff(page: Page) {
  let isReachable = false
  await page.route('**/_serverFn/**', async (route) => {
    if (!isReachable && projectsRequestOf(route.request()))
      return answer(route, { status: 'unavailable' })
    await route.fallback()
  })
  return () => {
    isReachable = true
  }
}

/** The catalogue answers one sofa, whatever is asked. */
async function answerOneSofa(page: Page) {
  const url = 'https://www.bonami.cz/p/arlo'
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: {
        status: 'ok',
        market: 'cz',
        results: [
          {
            id: 'bonami-cz:arlo',
            name: 'Arlo sofa',
            shop: 'bonami-cz',
            url,
            imageUrl: null,
            price: 1899000,
            oldPrice: null,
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
            affiliateUrl: url,
          },
        ],
        nextCursor: null,
      },
    }),
  )
}

const firstProject = (page: Page) =>
  page.getByRole('button', { name: 'Create your first project' })

test.describe('the account has a project', () => {
  test.use({ accountProjects: [KARLIN] })

  test('/projects shows loading, not "Create your first project", until the account answers', async ({
    page,
  }) => {
    const release = await holdAccountList(page)
    await page.goto('/projects')
    await expect(
      page
        .getByRole('main')
        .locator('[aria-busy="true"]')
        .filter({ has: page.locator('ul.grid') }),
    ).toBeVisible()
    // Said to screen readers: the live region itself is not busy (that would silence it).
    const status = page
      .getByRole('main')
      .getByRole('status')
      .filter({ hasText: 'Loading your projects' })
    await expect(status).toBeAttached()
    await expect(status).not.toHaveAttribute('aria-busy', 'true')
    // Long enough for the browser's own (empty) list to have been read.
    await page.waitForTimeout(800)
    await expect(firstProject(page)).toHaveCount(0)

    release()
    await expect(page.getByRole('link', { name: 'Open Karlín' })).toBeVisible()
    await expect(firstProject(page)).toHaveCount(0)
  })

  test("/editor on an empty browser opens the account's project and creates nothing", async ({
    page,
  }) => {
    await page.goto('/editor')
    await expect(page).toHaveURL(new RegExp(`/projects/${KARLIN.id}$`))
    await expect(
      page.getByRole('textbox', { name: 'Project name' }),
    ).toHaveValue('Karlín')

    await page.goto('/projects')
    await expect(page.getByRole('link', { name: /^Open / })).toHaveText([
      /Karlín/,
    ])
  })

  test('a link to the account\'s project waits for a slow account instead of "Project not found"', async ({
    page,
  }) => {
    const release = await holdAccountList(page)
    await page.goto(`/projects/${KARLIN.id}`)
    // Past the wait a copy already in this browser gets (2.5 s).
    await page.waitForTimeout(3000)
    await expect(page.getByText('Project not found')).toHaveCount(0)
    release()
    await expect(
      page.getByRole('textbox', { name: 'Project name' }),
    ).toHaveValue('Karlín')
  })

  test('/catalog "Put on a plan" waits for the account instead of "There are no projects yet."', async ({
    page,
  }) => {
    await answerOneSofa(page)
    const release = await holdAccountList(page)
    await page.goto('/catalog')
    await page
      .getByTestId('catalog-row')
      .filter({ hasText: 'Arlo sofa' })
      .getByRole('button', { name: 'Put on a plan' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Put on a plan' })
    await expect(dialog.locator('[aria-busy="true"]')).toBeVisible()
    await expect(dialog).not.toContainText('There are no projects yet.')
    release()
    await expect(dialog.getByRole('button', { name: /Karlín/ })).toBeVisible()
    await expect(dialog).not.toContainText('There are no projects yet.')
  })
})

test.describe('the account has no project', () => {
  test('/projects says "Create your first project" once the account has answered', async ({
    page,
  }) => {
    const release = await holdAccountList(page)
    await page.goto('/projects')
    await expect(
      page
        .getByRole('main')
        .locator('[aria-busy="true"]')
        .filter({ has: page.locator('ul.grid') }),
    ).toBeVisible()
    await expect(firstProject(page)).toHaveCount(0)
    release()
    await expect(firstProject(page)).toBeVisible()
  })
})

test.describe('the account cannot be reached', () => {
  test.use({ accountProjects: [KARLIN] })

  test('/projects gives an error with "Try again", never "Create your first project"', async ({
    page,
  }) => {
    const reach = await cutAccountOff(page)
    await page.goto('/projects')
    await expect(page.getByRole('alert')).toContainText(
      'could not be fetched from your account',
    )
    await expect(firstProject(page)).toHaveCount(0)
    reach()
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('link', { name: 'Open Karlín' })).toBeVisible()
  })

  test('/editor creates nothing and offers "Try again"', async ({ page }) => {
    const reach = await cutAccountOff(page)
    await page.goto('/editor')
    await expect(page.getByRole('alert')).toContainText(
      'could not be fetched from your account',
    )
    await expect(page).toHaveURL(/\/editor$/)
    reach()
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${KARLIN.id}$`))
  })
})
