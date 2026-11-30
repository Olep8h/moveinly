// Partner links (decision of 2026-11-30): a product keeps the shop's own address, and the link
// shown goes through the shop's partner program, chosen by the address's host (bonami.cz through
// Bonami.cz, bonami.sk through Bonami.sk...): a program of another domain does not count the sale.
// Another subdomain of a shop (m.bonami.cz) is taken as its main site (owner, 2026-11-30).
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

const parse = (url: string): URL | null => {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

/** The shop's own domain an address is on (the domain itself or any subdomain), or null. */
function shopDomainOf(address: URL): string | null {
  if (address.protocol !== 'https:' && address.protocol !== 'http:') return null
  const host = address.hostname.toLowerCase()
  return (
    Object.keys(PROGRAMS).find(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    ) ?? null
  )
}

/** The address on the shop's main site: another subdomain (m.bonami.cz) becomes www.<domain>. */
function onMainSite(address: URL, domain: string): string {
  const host = address.hostname.toLowerCase()
  if (host === domain || host === `www.${domain}`) return address.href
  const main = new URL(address.href)
  main.protocol = 'https:'
  main.hostname = `www.${domain}`
  main.port = ''
  return main.href
}

/** The partner program of a shop's address, by its host (the shop's domain or a subdomain); null for any other. */
export function partnerShopOf(url: string): ShopId | null {
  const address = parse(url)
  const domain = address && shopDomainOf(address)
  return domain ? PROGRAMS[domain] : null
}

/** The link to show for a shop's address: through its partner program when it has a template. */
export function partnerLink(
  url: string,
  templates: DeeplinkTemplates,
): { href: string; partner: boolean } {
  const address = parse(url)
  const domain = address && shopDomainOf(address)
  const template = domain ? templates[PROGRAMS[domain]] : undefined
  if (!address || !domain || !template) return { href: url, partner: false }
  return {
    href: template.replace(
      '{url}',
      encodeURIComponent(onMainSite(address, domain)),
    ),
    partner: true,
  }
}
