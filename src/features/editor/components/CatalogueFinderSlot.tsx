import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy, useState } from 'react'
import { focusFinderTrigger } from '#/features/catalogue/finderFocus'
import { useEditor } from '../state/EditorStoreProvider'
import type { ChoiceFlightPlan } from '#/features/catalogue/choiceFlight'

// The catalogue (with Motion and the virtual list) is its own chunk, loaded when first opened.
const CatalogueFinder = lazy(() =>
  import('#/features/catalogue/components/CatalogueFinder').then((module) => ({
    default: module.CatalogueFinder,
  })),
)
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
  return (
    <ClientOnly>
      <Suspense>
        {finder !== null && (
          <CatalogueFinder
            key={finder.itemId}
            itemId={finder.itemId}
            onClose={() => {
              focusFinderTrigger()
              close()
            }}
            onChosen={(next) => {
              close()
              setFlight(next)
              // The item's panel shows its product once this is drawn: its button is focused then.
              requestAnimationFrame(focusFinderTrigger)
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
