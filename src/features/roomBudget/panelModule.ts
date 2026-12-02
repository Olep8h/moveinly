import { useEffect, useState } from 'react'
import type { RoomBudgetPanel } from './components/RoomBudgetPanel'

type PanelComponent = typeof RoomBudgetPanel

// The panel (with Motion) is its own chunk, rendered once it is there, without `Suspense`, as
// "Find in catalogue" is (`catalogue/finderModule.ts`).
let loading: Promise<PanelComponent> | null = null
let loaded: PanelComponent | null = null

/** Starts loading the panel's chunk (once; again after a failure). */
export function loadRoomBudgetPanel(): Promise<PanelComponent> {
  loading ??= import('./components/RoomBudgetPanel').then(
    (module) => (loaded = module.RoomBudgetPanel),
    (error: unknown) => {
      loading = null
      throw error
    },
  )
  return loading
}

/** The panel's component once its chunk is there; asks for it while `isWanted`. */
export function useRoomBudgetPanelComponent(
  isWanted: boolean,
): PanelComponent | null {
  const [component, setComponent] = useState<PanelComponent | null>(
    () => loaded,
  )
  useEffect(() => {
    if (!isWanted || component !== null) return
    let isCurrent = true
    loadRoomBudgetPanel().then(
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
