// The partner link to a product: the shop's page wrapped in the eHUB deeplink of that shop's
// program. The templates are configuration (the Worker variable EHUB_DEEPLINKS, JSON from shop
// to a template with `{url}`), so a change of format touches one place; nothing is stored.
import { z } from 'zod'
import type { ShopId } from './types'

export type DeeplinkTemplates = Partial<Record<ShopId, string>>

const SHOP_IDS = [
  'bonami-cz',
  'bonami-sk',
  'nejlevnejsinabytek-cz',
  'kondela-cz',
  'kondela-sk',
  'tvojregal-sk',
] as const satisfies readonly ShopId[]

const templatesSchema = z.partialRecord(
  z.enum(SHOP_IDS),
  z.string().startsWith('https://').includes('{url}').max(500),
)

/** The templates from the Worker variable; none when it is missing or not as expected. */
export function deeplinkTemplates(text: string | undefined): DeeplinkTemplates {
  if (text === undefined || text === '') return {}
  try {
    const parsed = templatesSchema.safeParse(JSON.parse(text))
    if (parsed.success) return parsed.data
  } catch {
    // Not JSON: told below.
  }
  console.warn(
    'EHUB_DEEPLINKS is not valid: links go to the shops without the partner program',
  )
  return {}
}

/** The shop's address in its partner link; the address itself when the shop has no template. */
export function affiliateUrl(
  url: string,
  shop: ShopId,
  templates: DeeplinkTemplates,
): string {
  const template = templates[shop]
  return template ? template.replace('{url}', encodeURIComponent(url)) : url
}
