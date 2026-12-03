import { useEffect, useState } from 'react'
import { chunkView, createChunkLoader } from './chunkLoader'
import type { CatalogueFinder } from './components/CatalogueFinder'

type FinderComponent = typeof CatalogueFinder

// The panel (with Motion and the virtual list) is its own chunk. It is not `lazy` under
// `Suspense`: React holds a revealed boundary back for up to 300 ms after its fallback, and
// nothing in the panel (the session, the search) would start before that.
const finderChunk = createChunkLoader(() =>
  import('./components/CatalogueFinder').then(
    (module) => module.CatalogueFinder,
  ),
)

/** Starts loading the panel's chunk (once; again after a failure). */
export function loadCatalogueFinder(): Promise<FinderComponent> {
  return finderChunk.load()
}

/**
 * The panel's component once its chunk is there; asks for it while `isWanted`. A chunk that
 * could not be loaded (offline) is `failed` until `retry`, or until the panel is opened again.
 */
export function useCatalogueFinderComponent(isWanted: boolean) {
  const [component, setComponent] = useState<FinderComponent | null>(() =>
    finderChunk.loaded(),
  )
  const [failed, setFailed] = useState(false)
  /** Goes up with "Try again": the chunk is asked for once more. */
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!isWanted || component !== null) return
    let isCurrent = true
    setFailed(false)
    finderChunk.load().then(
      (next) => {
        if (isCurrent) setComponent(() => next)
      },
      () => {
        if (isCurrent) setFailed(true)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [isWanted, component, attempt])
  return {
    component,
    view: chunkView({ isWanted, value: component, failed }),
    retry: () => setAttempt((count) => count + 1),
  }
}
