import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useVisitFlag } from '../useVisitFlag'
import { PANEL_FLAGS } from '../visitFlags'
import { moreSummary } from './moreSummary'
import type { Item } from '#/domain'
import type { MoreNote } from './moreSummary'

/**
 * "More" in the item card: whether it is open (the same for every item, for the rest of the
 * visit) and, for its title line, what under it is not as usual.
 */
export function useItemMore(item: Item) {
  const [isOpen, setIsOpen] = useVisitFlag(PANEL_FLAGS.itemMore, false)
  const locale = getLocale()
  const size = (mm: number) => formatLength(mm, { unit: 'cm', locale })
  const text = (note: MoreNote): string => {
    switch (note.kind) {
      case 'shape':
        return m.editor_shape_item_ellipse()
      case 'elevation':
        return m.editor_more_elevation({ size: size(note.mm) })
      case 'clearance':
        return m.editor_more_clearance({ size: size(note.mm) })
      case 'ignore-overlap':
        return m.editor_more_ignore_overlap()
    }
  }
  const summary = moreSummary(item).map(text).join(' · ')
  return {
    isOpen,
    toggle: () => setIsOpen(!isOpen),
    /** Empty when everything under "More" is as usual. */
    summary,
  }
}
