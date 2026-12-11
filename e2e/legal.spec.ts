import { expect, test } from './fixtures'

const PAGES = [
  { path: '/privacy', lang: 'en', title: 'Privacy policy' },
  { path: '/cs/privacy', lang: 'cs', title: 'Zásady ochrany osobních údajů' },
  { path: '/terms', lang: 'en', title: 'Terms of use' },
  { path: '/cs/terms', lang: 'cs', title: 'Podmínky užívání' },
] as const

for (const { path, lang, title } of PAGES) {
  test(`${path} opens in its language, with the operator's name, IČO and e-mail`, async ({
    page,
  }) => {
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(page).toHaveTitle(`${title} · moveinly`)
    const article = page.getByRole('article')
    for (const placeholder of ['Oleh Panov', '19435134', 'hello@moveinly.app'])
      await expect(article).toContainText(placeholder)
  })
}

for (const { path, lang } of PAGES) {
  test(`${path} names its one address and the page in the other language`, async ({
    page,
  }) => {
    await page.goto(path)
    const hrefOf = async (selector: string) =>
      new URL((await page.locator(selector).getAttribute('href')) ?? '')
    const canonical = await hrefOf('link[rel="canonical"]')
    expect(canonical.protocol).toBe('https:')
    expect(canonical.pathname).toBe(path)
    const english = path.replace(/^\/cs/, '')
    expect((await hrefOf('link[hreflang="en"]')).pathname).toBe(english)
    expect((await hrefOf('link[hreflang="cs"]')).pathname).toBe(`/cs${english}`)
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      canonical.href,
    )
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
      'content',
      lang === 'cs' ? 'cs_CZ' : 'en_US',
    )
  })
}

test('the privacy policy covers partner links, the taste profile and cookies', async ({
  page,
}) => {
  await page.goto('/privacy')
  for (const heading of [
    'Your taste profile',
    'Signing out',
    'Deleting projects and your account',
    'Cookies and storage in your browser',
    'Partner links and shops',
    'Who helps us run moveinly',
    'Feedback you send us',
    'How we see whether moveinly works',
  ])
    await expect(
      page.getByRole('heading', { level: 2, name: heading }),
    ).toBeVisible()
  // The list of sections leads to each one.
  await page
    .getByRole('navigation', { name: 'On this page' })
    .getByRole('link', { name: 'Partner links and shops' })
    .click()
  await expect(page).toHaveURL(/\/privacy#partner-links$/)
  // The providers' own terms are plain links to their websites.
  await expect(
    page.getByRole('link', { name: 'Cloudflare Data Processing Addendum' }),
  ).toHaveAttribute(
    'href',
    'https://www.cloudflare.com/cloudflare-customer-dpa/',
  )
})

test('the home page links to both texts, in each language', async ({
  page,
}) => {
  await page.goto('/')
  const legal = page.getByRole('navigation', { name: 'Legal' })
  await expect(
    legal.getByRole('link', { name: 'Privacy policy' }),
  ).toHaveAttribute('href', '/privacy')
  await legal.getByRole('link', { name: 'Terms of use' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Terms of use',
  )

  await page.goto('/cs')
  const legalCs = page.getByRole('navigation', { name: 'Právní informace' })
  await expect(
    legalCs.getByRole('link', { name: 'Zásady ochrany osobních údajů' }),
  ).toHaveAttribute('href', '/cs/privacy')
  await expect(
    legalCs.getByRole('link', { name: 'Podmínky užívání' }),
  ).toHaveAttribute('href', '/cs/terms')
})

test('the sign-up form links to the terms and the privacy policy', async ({
  page,
}) => {
  await page.goto('/account?mode=sign-up')
  // The sign-up form (the page also holds the feedback form).
  const form = page
    .locator('form')
    .filter({ has: page.locator('a[href="/terms"]') })
  await expect(form).toContainText(
    'By creating an account or continuing with Google, you agree to the Terms of use',
  )
  const terms = form.getByRole('link', { name: /^Terms of use/ })
  await expect(terms).toHaveAttribute('href', '/terms')
  await expect(terms).toHaveAttribute('target', '_blank')
  await expect(
    form.getByRole('link', { name: /^Privacy policy/ }),
  ).toHaveAttribute('href', '/privacy')
  // The line sits right above "Create account", with no checkbox to tick.
  await expect(
    form.locator('p:has(a[href="/terms"]) + button[type="submit"]'),
  ).toHaveText('Create account')
  await expect(form.getByRole('checkbox')).toHaveCount(0)

  // A new tab with the text; the form keeps what was typed.
  const [tab] = await Promise.all([
    page.context().waitForEvent('page'),
    terms.click(),
  ])
  await expect(tab.getByRole('heading', { level: 1 })).toHaveText(
    'Terms of use',
  )
})

test('the sign-up form links to the texts in Czech', async ({ page }) => {
  await page.goto('/cs/account?mode=sign-up')
  const form = page.locator('form')
  await expect(
    form.getByRole('link', { name: /^podmínkami užívání/ }),
  ).toHaveAttribute('href', '/cs/terms')
  await expect(
    form.getByRole('link', { name: /^zásadami ochrany osobních údajů/ }),
  ).toHaveAttribute('href', '/cs/privacy')
  await expect(
    form.locator('p:has(a[href="/cs/terms"]) + button[type="submit"]'),
  ).toHaveText('Vytvořit účet')
})

test('on the home page the legal links start below the first screen, so nothing in view moves them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(
    footer.getByRole('link', { name: 'Privacy policy' }),
  ).toBeAttached()
  const box = await footer.boundingBox()
  expect(box?.y ?? 0).toBeGreaterThanOrEqual(800)
})
