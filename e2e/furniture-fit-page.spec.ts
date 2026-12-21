import { expect, test } from './fixtures'
import { comesAlive } from './support/visit'

// `/cs/vejde-se-nabytek`: the second guide in Czech, its sofa the home page's own.

const ADDRESS = '/cs/vejde-se-nabytek'

test('has its own title, address and data, and no other language', async ({
  page,
  request,
}) => {
  await page.goto(ADDRESS)
  await expect(page).toHaveTitle(
    'Vejde se nábytek do bytu? Rozměry a průchody · moveinly',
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
  const data = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ??
      '',
  ) as { '@graph': Array<{ '@type': string; url?: string }> }
  expect(data['@graph'].map((node) => node['@type'])).toEqual([
    'WebPage',
    'BreadcrumbList',
  ])
  expect(data['@graph'][0]?.url).toBe(await canonical.getAttribute('href'))
  expect((await request.get('/will-it-fit')).status()).toBe(404)
  await page.goto('/cs')
  await expect(
    page.getByRole('link', { name: 'Vejde se nábytek do bytu?' }),
  ).toHaveAttribute('href', ADDRESS)
  await page.goto('/')
  await expect(page.locator(`a[href="${ADDRESS}"]`)).toHaveCount(0)
})

test('the sofa moves with the arrow keys and says whether it fits', async ({
  page,
}) => {
  await page.goto(ADDRESS)
  await comesAlive(page)
  const sofa = page.getByRole('button', { name: /^Pohovka široká 200 cm/ })
  const verdict = page.getByRole('main').locator('p[aria-live="polite"]')
  await expect(verdict).toHaveText('Vejde se')
  await sofa.focus()
  for (let step = 0; step < 4; step++)
    await page.keyboard.press('Shift+ArrowUp')
  await expect(verdict).toHaveText('Sem se nevejde')
})

test('the sofa can be dragged', async ({ page }) => {
  await page.goto(ADDRESS)
  await comesAlive(page)
  const sofa = page.getByRole('button', { name: /^Pohovka široká 200 cm/ })
  await sofa.scrollIntoViewIfNeeded()
  const box = await sofa.boundingBox()
  if (!box) throw new Error('no sofa')
  const from = { x: box.x + box.width / 4, y: box.y + box.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y - box.height, { steps: 5 })
  await page.mouse.up()
  await expect(
    page.getByRole('main').locator('p[aria-live="polite"]'),
  ).toHaveText('Sem se nevejde')
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('the distances are open, the rest is folded, in the HTML, and opens', async ({
    page,
  }) => {
    await page.goto(ADDRESS)
    expect(await page.locator('details[open]').count()).toBe(0)
    await expect(
      page.getByRole('table', { name: 'Volné místo, se kterým počítat' }),
    ).toBeVisible()
    // What moveinly does not check is never folded.
    await expect(page.getByText(/kontroluje místo v\spokoji/)).toBeVisible()
    const text = (await page.locator('main').textContent())?.replace(
      /\u00a0/g,
      ' ',
    )
    for (const part of [
      'Bez konferenčního stolku získáte 100 cm navíc.',
      'Dohromady 315 cm.',
      'potřebuje místnost na šířku 290 cm',
      'vystačíte se 165 cm',
      'Stěny nebývají rovné',
      'Pohovka projde rovně',
      'je to stůl 150 × 200 cm',
    ])
      expect(text).toContain(part)

    const table = page.getByRole('table', { name: /^Největší rozměr/ })
    await expect(table).toBeHidden()
    await page.getByText('Zobrazit tabulku podle místnosti').click()
    await expect(table.getByRole('row', { name: /^240/ })).toContainText(
      /120\scm\s*90\scm\s*120\scm\s*bez stolku/,
    )
    await expect(table.getByRole('row', { name: /^360/ })).toContainText(
      /200\scm a\svíc\s*210\scm\s*140\scm\s*se stolkem/,
    )
  })
})

test('the typical sizes are general, open and lead to the catalogue', async ({
  page,
}) => {
  await page.goto(ADDRESS)
  const table = page.getByRole('table', { name: /^Běžné rozměry nábytku/ })
  await expect(table).toBeVisible()
  await expect(table.getByRole('row')).toHaveCount(12)
  await expect(
    table.getByRole('row', { name: /^Postel, matrace 160 × 200/ }),
  ).toContainText(/165–180\scm\s*205–220\scm/)
  const section = page.getByRole('region', { name: 'Orientační rozměry' })
  await expect(
    section.getByText(
      /^Orientační hodnoty, konkrétní rozměry najdete u\sproduktu\./,
    ),
  ).toBeVisible()
  await expect(
    section.getByRole('link', { name: 'Prohlédnout katalog nábytku' }),
  ).toHaveAttribute('href', '/cs/catalog')
  // No price and no shop: the feeds serve the catalogue only (owner, 2026-12-21).
  expect(await page.locator('main').textContent()).not.toMatch(
    /Kč|€|e-shop\w*\.cz/,
  )
})

test('the invitation leads to a new account and on to a new project', async ({
  page,
}) => {
  await page.goto(ADDRESS)
  await expect(
    page.getByRole('link', { name: 'Založit účet zdarma' }),
  ).toHaveAttribute(
    'href',
    /^\/cs\/account\?mode=sign-up&next=%2Fprojects%2Fnew$/,
  )
})
