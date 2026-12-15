import { expect, test } from './fixtures'

// What search engines and link previews read (owner, 2026-12-11): the home page's own title in each
// language, its preview picture and JSON-LD, and the app's screens kept out of search results.

const HOMES = [
  {
    path: '/',
    title: 'moveinly · Apartment planner: floor plan, furniture, budget',
    image: '/og/moveinly-en.png',
  },
  {
    path: '/cs',
    title: 'moveinly · Plánovač bytu: půdorys, nábytek a rozpočet',
    image: '/og/moveinly-cs.png',
  },
] as const

for (const { path, title, image } of HOMES) {
  test(`${path} has its language's title, preview picture and JSON-LD`, async ({
    page,
    request,
  }) => {
    await page.goto(path)
    await expect(page).toHaveTitle(title)
    const picture = new URL(
      (await page
        .locator('meta[property="og:image"]')
        .getAttribute('content')) ?? '',
    )
    expect(picture.pathname).toBe(image)
    const served = await request.get(picture.pathname)
    expect(served.status()).toBe(200)
    expect(served.headers()['content-type']).toBe('image/png')
    await expect(page.locator('meta[name="seznam-wmt"]')).toHaveAttribute(
      'content',
      '1Whdnm9zEauOafHz3IlucGmmmYWsPJsZ',
    )
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    )
    const data = JSON.parse(
      (await page
        .locator('script[type="application/ld+json"]')
        .textContent()) ?? '',
    ) as { '@graph': Array<{ '@type': string }> }
    expect(data['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'WebSite',
      'SoftwareApplication',
    ])
  })
}

test("the app's screens ask search engines to leave them out; the public pages do not", async ({
  request,
}) => {
  for (const path of ['/editor', '/cs/catalog', '/style', '/projects'])
    expect((await request.get(path)).headers()['x-robots-tag']).toBe(
      'noindex, nofollow',
    )
  // A site that is not indexed (the preview build `pnpm dev` runs) marks every page.
  const robots = await (await request.get('/robots.txt')).text()
  if (robots.includes('Disallow: /\n')) return
  for (const path of ['/', '/cs/privacy'])
    expect((await request.get(path)).headers()['x-robots-tag']).toBeUndefined()
})
