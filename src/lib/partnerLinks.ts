// Partner links (decision of 2026-11-30): a product keeps the shop's own address, and the link
// shown goes through the shop's partner program, chosen by the address's host (bonami.cz through
// Bonami.cz, bonami.sk through Bonami.sk...): a program of another domain does not count the sale.
import type { DeeplinkTemplates } from '#/server/catalogue/affiliate'
import type { ShopId } from '#/server/catalogue/types'

const PROGRAMS: Readonly<Record<string, ShopId>> = {
  'bonami.cz': 'bonami-cz',
  'bonami.sk': 'bonami-sk',
  'kondela.cz': 'kondela-cz',
  'kondela.sk': 'kondela-sk',
  'nejlevnejsinabytek.cz': 'nejlevnejsinabytek-cz',
  'tvojregal.sk': 'tvojregal-sk',
}

/** The partner program of a shop's address, by its host (with or without `www.`); null for any other. */
export function partnerShopOf(url: string): ShopId | null {
  let address: URL
  try {
    address = new URL(url)
  } catch {
    return null
  }
  if (address.protocol !== 'https:' && address.protocol !== 'http:') return null
  const host = address.hostname.toLowerCase().replace(/^www\./, '')
  return Object.hasOwn(PROGRAMS, host) ? PROGRAMS[host] : null
}

/** The link to show for a shop's address: through its partner program when it has a template. */
export function partnerLink(
  url: string,
  templates: DeeplinkTemplates,
): { href: string; partner: boolean } {
  const shop = partnerShopOf(url)
  const template = shop === null ? undefined : templates[shop]
  return template
    ? {
        href: template.replace('{url}', encodeURIComponent(url)),
        partner: true,
      }
    : { href: url, partner: false }
}
