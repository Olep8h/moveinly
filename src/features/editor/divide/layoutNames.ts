// Names of layouts and of the rooms they imply, in the page's language.
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { Layout, LayoutRoom } from '#/domain'

/** "2+kk" in Czech, "1 bedroom" in English. */
export function layoutName(layout: Layout): string {
  if (layout === 'other') return m.template_layout_other()
  if (getLocale() === 'cs') return layout
  const bedrooms = Number(layout[0]) - 1
  if (bedrooms === 0) return m.template_layout_studio()
  return bedrooms === 1
    ? m.template_layout_one_bedroom()
    : m.template_layout_bedrooms({ count: bedrooms })
}

export const LAYOUT_ROOM_NAMES: Record<LayoutRoom, () => string> = {
  'living-kitchen': m.template_room_living_kitchen,
  living: m.template_room_living,
  kitchen: m.template_room_kitchen,
  bedroom: m.template_room_bedroom,
  bathroom: m.template_room_bathroom,
  hall: m.template_room_hall,
}
