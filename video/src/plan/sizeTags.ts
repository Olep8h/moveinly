// The real sizes written by a few pieces as they land: "160 × 200 cm".
import { mmToPx } from '#/domain'
import { isInside, SAFE } from '../layout/frame'
import { FLAT } from './flat'
import type { Viewport } from '#/domain'
import type { Locale } from '../text/messages'

/** The pieces that say their size, the biggest and most familiar ones. */
export const SIZED_ITEMS = ['bed', 'dining-table', 'wardrobe'] as const

/** "160 × 200 cm": width by depth in centimetres, as a shop writes it. */
export function sizeText(width: number, depth: number, locale: Locale): string {
  const cm = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })
  return `${cm.format(width / 10)} × ${cm.format(depth / 10)} cm`
}

export interface PlacedTag {
  id: string
  text: string
  x: number
  y: number
}

/** Where each sized piece's tag goes on screen, for those whose tag stays in the safe area. */
export function sizeTags(viewport: Viewport, locale: Locale): PlacedTag[] {
  return SIZED_ITEMS.flatMap((id) => {
    const item = FLAT.items.find((each) => each.id === id)
    if (!item) return []
    const text = sizeText(item.width, item.depth, locale)
    const at = mmToPx(item, viewport)
    const width = text.length * 16 + 40
    const box = { x: at.x - width / 2, y: at.y - 24, width, height: 48 }
    return isInside(box, SAFE) ? [{ id, text, x: at.x, y: at.y }] : []
  })
}
