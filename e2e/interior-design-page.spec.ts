import { expect, test } from './fixtures'
import { comesAlive } from './support/visit'
import { photosOfRound } from '../src/domain/taste/quiz'

// `/cs/navrh-interieru-online`: the third guide in Czech, the quiz's first round on top.

const ADDRESS = '/cs/navrh-interieru-online'
const FIRST = photosOfRound('L1').map((photo) => photo.id)

test('has its own title, address and data, and no other language', async ({
  page,
  request,
}) => {
  await page.goto(ADDRESS)
  await expect(page).toHaveTitle(
    'Návrh interiéru online zdarma: byt, nábytek i 3D · moveinly',
  )
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  const canonical = page.locator('link[rel="canonical"]')
  expect(new URL((await canonical.getAttribute('href')) ?? '').pathname).toBe(
    ADDRESS,
  )
  const alternate = page.locator('link[rel="alternate"][hreflang]')
  await expect(alternate).toHaveCount(1)
  await expect(alternate).toHaveAttribute('hreflang', 'cs')
  const data = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ??
      '',
  ) as { '@graph': Array<{ '@type': string; url?: string }> }
  expect(data['@graph'].map((node) => node['@type'])).toEqual([
    'WebPage',
    'BreadcrumbList',
  ])
  expect(data['@graph'][0]?.url).toBe(await canonical.getAttribute('href'))
  expect((await request.get('/interior-design-online')).status()).toBe(404)
  await page.goto('/cs')
  await expect(
    page.getByRole('link', { name: 'Návrh interiéru online zdarma' }),
  ).toHaveAttribute('href', ADDRESS)
  await page.goto('/')
  await expect(page.locator(`a[href="${ADDRESS}"]`)).toHaveCount(0)
})

test('the first round goes on to the quiz with what was picked, without an account', async ({
  page,
}) => {
  await page.goto(ADDRESS)
  await comesAlive(page)
  const trial = page.getByRole('region', { name: 'Začněte stylem' })
  const photos = trial.getByRole('checkbox')
  await expect(photos).toHaveCount(4)
  const go = trial.getByRole('link', { name: 'Pokračovat' })
  await expect(go).toHaveAttribute('href', '/cs/style')
  await photos.nth(1).check()
  await photos.nth(3).check()
  await photos.nth(0).click()
  await expect(photos.nth(0)).not.toBeChecked()
  await expect(trial.getByText('Vyberte nejvýš dva pokoje.')).toBeVisible()
  await expect(go).toHaveAttribute(
    'href',
    `/cs/style?first=${encodeURIComponent(`${FIRST[1]},${FIRST[3]}`)}`,
  )

  await go.click()
  await expect(page.getByText('Kolo 2 z 9').first()).toBeVisible()
  await page.getByRole('button', { name: 'Zpět' }).click()
  await expect(page.getByText('Kolo 1 z 9').first()).toBeVisible()
  const round = page.getByRole('checkbox')
  await expect(round.nth(1)).toBeChecked()
  await expect(round.nth(3)).toBeChecked()
  await expect(round.nth(0)).not.toBeChecked()
})

test('an address with photos of another round opens the quiz from its start', async ({
  page,
}) => {
  const other = photosOfRound('L2')[0].id
  await page.goto(`/cs/style?first=${other}`)
  await expect(page.getByText(/^Kolo \d z 9/)).toHaveCount(0)
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('everything is in the HTML, folded, and the picture waits', async ({
    page,
  }) => {
    await page.goto(ADDRESS)
    expect(await page.locator('details[open]').count()).toBe(0)
    await expect(
      page.getByRole('link', { name: 'Pokračovat' }),
    ).toHaveAttribute('href', '/cs/style')
    const picture = page.getByRole('img', { name: /^Byt 2\+kk ve 3D/ })
    await expect(picture).toHaveAttribute('loading', 'lazy')
    const text = (await page.locator('main').textContent())?.replace(
      /\u00a0/g,
      ' ',
    )
    for (const part of [
      'Celý byt si pak projdete ve 3D.',
      'Obrázky hotového interiéru (vizualizace) zatím nevytváříme.',
      'beta, na žádost',
      'vedle postele s 60 cm',
      'Vyplatí se u rekonstrukce',
      'odkazy do nich jsou partnerské',
    ])
      expect(text).toContain(part)
  })
})

test('the invitation and "Začít návrh" lead to a new account and on to a new project', async ({
  page,
}) => {
  await page.goto(ADDRESS)
  for (const name of ['Založit účet zdarma', 'Začít návrh'])
    await expect(
      page.getByRole('main').getByRole('link', { name }),
    ).toHaveAttribute(
      'href',
      /^\/cs\/account\?mode=sign-up&next=%2Fprojects%2Fnew$/,
    )
})
