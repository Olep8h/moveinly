// The shops' names as people know them (a shop's id names its market too).
import type { ShopId } from '#/server/catalogue/types'

const NAMES: Record<ShopId, string> = {
  'bonami-cz': 'Bonami',
  'bonami-sk': 'Bonami',
  'nejlevnejsinabytek-cz': 'Nejlevnějšínábytek',
  'kondela-cz': 'Kondela',
  'kondela-sk': 'Kondela',
  'tvojregal-sk': 'Tvojregal',
}

export const shopName = (shop: ShopId): string => NAMES[shop]
