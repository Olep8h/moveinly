import { m } from '#/paraglide/messages'
import type { Notice } from '../state/types'

/** Why the last action did nothing, as the hint line says it; null without a notice. */
export function noticeText(notice: Notice | null): string | null {
  if (notice === 'opening-in-the-way')
    return m.editor_notice_opening_in_the_way()
  if (notice === 'corner-has-opening')
    return m.editor_notice_corner_has_opening()
  if (notice === 'no-room-for-opening')
    return m.editor_notice_no_room_for_opening()
  if (notice === 'side-has-opening') return m.editor_notice_side_has_opening()
  if (notice === 'no-room-for-copy') return m.editor_notice_no_room_for_copy()
  if (notice === 'room-divided') return m.editor_notice_room_divided()
  if (notice === 'wall-stops-short') return m.editor_notice_wall_stops_short()
  if (notice === 'nothing-under') return m.editor_notice_nothing_under()
  if (notice === 'locked') return m.editor_notice_locked()
  if (notice === 'no-wall-there') return m.editor_notice_no_wall_there()
  if (notice === 'size-from-product') return m.editor_notice_size_from_product()
  if (notice === 'product-size-applied')
    return m.editor_notice_product_size_applied()
  if (notice === 'no-catalogue-kind') return m.editor_notice_no_catalogue_kind()
  if (notice === 'product-not-placed')
    return m.editor_notice_product_not_placed()
  if (notice === 'choice-not-last') return m.editor_notice_choice_not_last()
  return null
}
