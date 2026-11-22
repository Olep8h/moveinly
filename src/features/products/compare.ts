// Comparing prices: a link out to a price comparison site that searches for the product by
// its name. Nothing is fetched and no price is shown in the app: the user goes and looks.
import type { Product } from '#/domain'

/** The longest search text sent: what a search box takes. */
const MAX_QUERY_LENGTH = 120

const SITES = {
  // The comparison site people in Czechia use.
  cs: {
    site: 'Heureka',
    address: (query: string) => {
      const url = new URL('https://www.heureka.cz/')
      url.searchParams.set('h[fraze]', query)
      return url.href
    },
  },
  en: {
    site: 'Google Shopping',
    address: (query: string) => {
      const url = new URL('https://www.google.com/search')
      url.searchParams.set('tbm', 'shop')
      url.searchParams.set('q', query)
      return url.href
    },
  },
} as const

/** What to search for: the name of the product without the shop's name tacked on after it. */
function searchText({ name, store }: Pick<Product, 'name' | 'store'>): string {
  let text = name.replace(/\s+/g, ' ').trim()
  // The shop as it may stand at the end of a title: its name, or its address without the ending.
  const shop = store?.trim().toLowerCase() ?? ''
  const shops = [shop, shop.replace(/^www\./, '').replace(/\.[a-z]{2,}$/, '')]
  for (const tail of shops) {
    if (tail === '' || !text.toLowerCase().endsWith(tail)) continue
    // "Sofa | Shop", "Sofa – Shop": the page's title, not the product's name. Only after a
    // dividing mark: "IKEA KIVIK" keeps its first word.
    const before = text.slice(0, text.length - tail.length)
    if (/(?:\s*[|–—]\s*|\s+-\s+)$/.test(before) || before.trim() === '') {
      text = before
      break
    }
  }
  text = text.replace(/[\s|–—-]+$/, '').trim()
  if (text.length <= MAX_QUERY_LENGTH) return text
  // Cut at a word, not through one (unless the name is one long word).
  const cut = text.slice(0, MAX_QUERY_LENGTH)
  const space = cut.lastIndexOf(' ')
  return (space > 0 ? cut.slice(0, space) : cut).trim()
}

/**
 * Where to compare prices for a product, for the language of the interface: the site's name
 * and the address of its search for the product. Null for a product without a usable name.
 */
export function priceComparison(
  product: Pick<Product, 'name' | 'store'>,
  locale: keyof typeof SITES,
): { site: string; url: string } | null {
  const query = searchText(product)
  if (query === '') return null
  const { site, address } = SITES[locale]
  return { site, url: address(query) }
}
