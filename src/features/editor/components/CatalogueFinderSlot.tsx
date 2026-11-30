import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy } from 'react'
import { focusFinderTrigger } from '#/features/catalogue/finderFocus'
import { useEditor } from '../state/EditorStoreProvider'

// The catalogue (with Motion and the virtual list) is its own chunk, loaded when first opened.
const CatalogueFinder = lazy(() =>
  import('#/features/catalogue/components/CatalogueFinder').then((module) => ({
    default: module.CatalogueFinder,
  })),
)

/** Where "Find in catalogue" opens over the plan; closing it puts the focus back on the item. */
export function CatalogueFinderSlot() {
  const finder = useEditor((state) => state.catalogueFinder)
  const close = useEditor((state) => state.closeCatalogueFinder)
  if (finder === null) return null
  return (
    <ClientOnly>
      <Suspense>
        <CatalogueFinder
          key={finder.itemId}
          itemId={finder.itemId}
          onClose={() => {
            focusFinderTrigger()
            close()
          }}
        />
      </Suspense>
    </ClientOnly>
  )
}
