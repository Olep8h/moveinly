import { useEffect, useState } from 'react'
import type { CatalogueFinder } from './components/CatalogueFinder'

type FinderComponent = typeof CatalogueFinder

// The panel (with Motion and the virtual list) is its own chunk. It is not `lazy` under
// `Suspense`: React holds a revealed boundary back for up to 300 ms after its fallback, and
// nothing in the panel (the session, the search) would start before that.
let loading: Promise<FinderComponent> | null = null
let loaded: FinderComponent | null = null

/** Starts loading the panel's chunk (once; again after a failure). */
export function loadCatalogueFinder(): Promise<FinderComponent> {
  loading ??= import('./components/CatalogueFinder').then(
    (module) => (loaded = module.CatalogueFinder),
    (error: unknown) => {
      loading = null
      throw error
    },
  )
  return loading
}

/** The panel's component once its chunk is there; asks for it while `isWanted`. */
export function useCatalogueFinderComponent(
  isWanted: boolean,
): FinderComponent | null {
  const [component, setComponent] = useState<FinderComponent | null>(
    () => loaded,
  )
  useEffect(() => {
    if (!isWanted || component !== null) return
    let isCurrent = true
    loadCatalogueFinder().then(
      (next) => {
        if (isCurrent) setComponent(() => next)
      },
      // Not loaded (offline): the next opening asks again.
      () => undefined,
    )
    return () => {
      isCurrent = false
    }
  }, [isWanted, component])
  return component
}
