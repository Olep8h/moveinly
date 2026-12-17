import { expect, test } from './fixtures'
import { fakeAuth } from './support/fakeAuth'
import { comesAlive } from './support/visit'
import type { Page } from '@playwright/test'

// `/cs/pudorys-bytu-online` (owner, 2026-12-17): the first Czech guide, at its own address and in
// one language. What a person types on it goes with them through the sign-up.

const ADDRESS = '/cs/pudorys-bytu-online'

const goOn = (page: Page) =>
  page.getByRole('link', { name: 'Pokračovat ve vlastním plánu' })

async function typeSize(page: Page, area: string, layout: string) {
  await page.goto(ADDRESS)
  await comesAlive(page)
  await page.getByLabel('Plocha v m²').fill(area)
  await page.getByLabel('Dispozice').selectOption(layout)
}

/** The form of the flat's size, filled in with what was typed on the guide. */
async function expectFilledForm(page: Page, area: string, layout: string) {
  await expect(
    page.getByRole('heading', { name: 'Velikost vašeho bytu' }),
  ).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Plocha' })).toHaveValue(area)
  await expect(page.getByLabel('Dispozice')).toHaveValue(layout)
}

test('has its own title, address and data, and no other language', async ({
  page,
  request,
}) => {
  await page.goto(ADDRESS)
  await expect(page).toHaveTitle(
    'Půdorys bytu online zdarma: 2+kk, 3+1 i panelák · moveinly',
  )
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  const canonical = page.locator('link[rel="canonical"]')
  await expect(canonical).toHaveCount(1)
  expect(new URL((await canonical.getAttribute('href')) ?? '').pathname).toBe(
    ADDRESS,
  )
  const alternate = page.locator('link[rel="alternate"][hreflang]')
  await expect(alternate).toHaveCount(1)
  await expect(alternate).toHaveAttribute('hreflang', 'cs')
  expect(await alternate.getAttribute('href')).toBe(
    await canonical.getAttribute('href'),
  )
  const data = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ??
      '',
  ) as { '@graph': Array<{ '@type': string }> }
  expect(data['@graph'].map((node) => node['@type'])).toEqual([
    'WebPage',
    'BreadcrumbList',
  ])
  // The language it does not have: its home page, and no page at the route's own name.
  await expect(
    page.getByRole('link', { name: /^(English|EN)/ }).first(),
  ).toHaveAttribute('href', '/')
  expect((await request.get('/floor-plan-online')).status()).toBe(404)
  // The home page in Czech leads here, the English one does not.
  await page.goto('/cs')
  await expect(
    page.getByRole('link', { name: 'Půdorys bytu online' }),
  ).toHaveAttribute('href', ADDRESS)
  await page.goto('/')
  await expect(page.locator(`a[href="${ADDRESS}"]`)).toHaveCount(0)
})

test('the tables add up', async ({ page }) => {
  await page.goto(ADDRESS)
  for (const flat of ['bytu 2+kk', 'bytu 3+1'])
    await page.locator('summary').filter({ hasText: flat }).click()
  const total = (caption: string) =>
    page.getByRole('table', { name: caption }).locator('tfoot')
  await expect(total('Místnosti ukázkového bytu 2+kk')).toContainText(
    '48,81 m²',
  )
  await expect(total('Místnosti ukázkového bytu 3+1')).toContainText('70,59 m²')
  await expect(page.getByRole('main')).toContainText(/stálo 50,0\sm²/)
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('everything is folded, in the HTML, and opens', async ({ page }) => {
    await page.goto(ADDRESS)
    const folds = page.getByRole('main').locator('details')
    await expect(folds.first()).toBeAttached()
    expect(await page.locator('details[open]').count()).toBe(0)
    // The drawings are there at once, their sizes one click away.
    await expect(page.getByRole('img', { name: /^Půdorys bytu/ })).toHaveCount(
      2,
    )
    for (const text of [
      'Koupelna a předsíň se do čísla nepočítají',
      'nařízení vlády č. 366/2013',
      'Než začnete bourat, zavolejte statika.',
      'Další přidávejte k ní.',
      'Výkresy pro úřad nebo stavbu musí připravit projektant.',
    ])
      expect(
        (await page.locator('main').textContent())?.replace(/\u00a0/g, ' '),
      ).toContain(text)

    const answer = page.getByText('Potřebujete jen účet')
    await expect(answer).toBeHidden()
    await page.getByText('Je kreslení půdorysu opravdu zdarma?').click()
    await expect(answer).toBeVisible()
  })
})

test('a question opens and closes with the keyboard, the others stay as they are', async ({
  page,
}) => {
  await page.goto(ADDRESS)
  await comesAlive(page)
  const question = page
    .locator('summary')
    .filter({ hasText: 'Musím něco instalovat?' })
  const answer = page.getByText('Vše běží v prohlížeči.')
  await question.focus()
  await page.keyboard.press('Enter')
  await expect(answer).toBeVisible()
  await expect(page.locator('details[open]')).toHaveCount(1)
  await page.keyboard.press('Space')
  await expect(answer).toBeHidden()
})

test('the size typed here is in the form after a new account is made, and is kept nowhere on the device', async ({
  page,
}) => {
  await fakeAuth(page)
  await typeSize(page, '68,5', '3+1')
  await expect(page.getByRole('status').first()).toContainText(
    'obývací pokoj, kuchyně, dvě ložnice, koupelna, předsíň',
  )
  await goOn(page).click()

  // The account page, on "Create account"; the size is in the address and only there.
  await expect(page.getByLabel('Jméno')).toBeVisible()
  expect(new URL(page.url()).searchParams.get('next')).toBe(
    '/projects/new?start=size&area=68.5&layout=3-1',
  )
  const kept = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  )
  expect(kept).not.toMatch(/68[.,]5|3-1|3\+1/)

  await page.getByLabel('Jméno').fill('Ann')
  await page.getByLabel('E-mail').fill('new@example.com')
  await page.getByLabel('Heslo').fill('long enough password')
  await page.getByLabel('Heslo').press('Enter')
  const code = page.getByLabel('Kód z e-mailu')
  await code.fill('123456')
  await code.press('Enter')

  await expect(page).toHaveURL(/\/cs\/projects\/new\?start=size/)
  await expectFilledForm(page, '68,5', '3+1')

  // One click more, and the flat is on the plan with the rooms of its layout.
  await page.getByRole('button', { name: 'Pokračovat na plán' }).click()
  await expect(page).toHaveURL(/\/cs\/projects\/(?!new)[^/]+$/)
  const guide = page.getByTestId('divide-guide')
  await expect(guide.getByRole('button', { name: 'Ložnice' })).toHaveCount(2)
  await expect(guide.getByRole('button', { name: 'Kuchyně' })).toBeVisible()
})

test('the size comes back from the trip to Google', async ({ page }) => {
  await fakeAuth(page)
  await typeSize(page, '42', '2+kk')
  await goOn(page).click()
  await page.getByRole('button', { name: 'Pokračovat přes Google' }).click()
  await expectFilledForm(page, '42', '2+kk')
})

test.describe('signed in', () => {
  test.use({ account: 'signed-in' })

  test('goes straight to the filled form', async ({ page }) => {
    await typeSize(page, '54', '1+kk')
    await goOn(page).click()
    await expectFilledForm(page, '54', '1+kk')
  })
})

test('an area one cannot use is said, and the way on stays open', async ({
  page,
}) => {
  await typeSize(page, '5', '2+kk')
  await expect(page.getByRole('status').first()).toHaveText(
    /Zadejte plochu v\sm², od 15 do 300\./,
  )
  await expect(goOn(page)).toHaveAttribute(
    'href',
    /next=%2Fprojects%2Fnew%3Fstart%3Dsize%26layout%3D2-kk/,
  )
})
