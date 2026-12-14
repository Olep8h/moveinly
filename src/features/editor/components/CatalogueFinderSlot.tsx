import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy, useEffect, useState } from 'react'
import { focusFinderTrigger } from '#/features/catalogue/finderFocus'
import { useCatalogueFinderComponent } from '#/features/catalogue/finderModule'
import { FinderFrame } from '#/features/catalogue/components/FinderFrame'
import { markCatalogueOpen } from '#/features/catalogue/timing'
import { useEditor } from '../state/EditorStoreProvider'
import type { ChoiceFlightPlan } from '#/features/catalogue/choiceFlight'

// Shown only after a choice, so the finder's chunk is there already.
const ChoiceFlight = lazy(() =>
  import('#/features/catalogue/components/ChoiceFlight').then((module) => ({
    default: module.ChoiceFlight,
  })),
)

/**
 * Where "Find in catalogue" opens over the plan; closing it puts the focus back on the item.
 * A chosen product's flight outlives the panel, so it is shown here.
 */
export function CatalogueFinderSlot() {
  const finder = useEditor((state) => state.catalogueFinder)
  const close = useEditor((state) => state.closeCatalogueFinder)
  const [flight, setFlight] = useState<ChoiceFlightPlan | null>(null)
  const openItemId = finder?.itemId ?? null
  // The panel's own chunk (`finderModule.ts`): rendered once it is there, without `Suspense`;
  // until then its frame stands in, also to say that it could not be loaded (offline).
  const chunk = useCatalogueFinderComponent(finder !== null)
  const CatalogueFinder = chunk.component
  // The start of "open to the first rows" (`catalogue/timing.ts`): before the chunk is loaded.
  useEffect(() => {
    if (openItemId !== null) markCatalogueOpen()
  }, [openItemId])
  return (
    <ClientOnly>
      <Suspense>
        {finder !== null && CatalogueFinder !== null && (
          <CatalogueFinder
            key={finder.itemId}
            itemId={finder.itemId}
            isInPlace={chunk.hasWaited}
            onClose={() => {
              focusFinderTrigger(finder.itemId)
              close()
            }}
            onChosen={(next) => {
              close()
              setFlight(next)
              // The item's panel shows its product once this is drawn: its button is focused then.
              const { itemId } = finder
              requestAnimationFrame(() => focusFinderTrigger(itemId))
            }}
          />
        )}
        {(chunk.view === 'loading' || chunk.view === 'failed') && (
          <FinderFrame
            hasFailed={chunk.view === 'failed'}
            onRetry={chunk.retry}
            onClose={() => {
              if (openItemId !== null) focusFinderTrigger(openItemId)
              close()
            }}
          />
        )}
        {flight !== null && (
          <ChoiceFlight flight={flight} onDone={() => setFlight(null)} />
        )}
      </Suspense>
    </ClientOnly>
  )
}
