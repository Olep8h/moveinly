import { useId } from 'react'
import { Search } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { catalogueKindsFor } from '#/domain'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { FINDER_TRIGGER_ATTRIBUTE } from '#/features/catalogue/finderFocus'
import { useFinderWarmUp } from '#/features/catalogue/useFinderWarmUp'
import { m } from '#/paraglide/messages'
import type { Item } from '#/domain'

/**
 * "Find in catalogue" for an item (or "another" when it is a product already). For a kind the
 * catalogue does not have, it is off and says so.
 */
export function FindInCatalogue({
  item,
  another = false,
}: {
  item: Item
  another?: boolean
}) {
  const openCatalogueFinder = useEditor((state) => state.openCatalogueFinder)
  const noteId = useId()
  const hasKind = catalogueKindsFor(item.kind).length > 0
  useFinderWarmUp(hasKind)
  return (
    <>
      <Button
        variant={another ? 'ghost' : 'secondary'}
        size="sm"
        className={another ? 'justify-start' : undefined}
        aria-keyshortcuts="K"
        disabled={!hasKind}
        aria-describedby={hasKind ? undefined : noteId}
        {...{ [FINDER_TRIGGER_ATTRIBUTE]: item.id }}
        onClick={() => openCatalogueFinder(item.id)}
      >
        <Search />
        {another ? m.catalogue_find_another() : m.catalogue_find()}
      </Button>
      {!hasKind && (
        <p id={noteId} className="text-muted-foreground text-xs text-pretty">
          {m.catalogue_no_kind()}
        </p>
      )}
    </>
  )
}
