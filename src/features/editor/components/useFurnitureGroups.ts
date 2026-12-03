import { useCallback, useEffect, useState } from 'react'
import {
  FURNITURE_GROUPS_KEY,
  furnitureGroupToggled,
  initialFurnitureGroups,
  openFurnitureGroups,
  readFurnitureGroups,
  searchChanged,
} from './furnitureGroups'
import { visitStorage } from './visitFlags'
import type { ItemCategory } from '../items/catalogue'

function remembered(): ItemCategory[] | null {
  try {
    return readFurnitureGroups(
      visitStorage()?.getItem(FURNITURE_GROUPS_KEY) ?? null,
    )
  } catch {
    return null
  }
}

/**
 * The open rooms of the furniture list (`furnitureGroups.ts`): remembered for the visit; while
 * `query` is not empty, every room in `matched` is open until the person closes it.
 */
export function useFurnitureGroups(
  query: string,
  matched: readonly ItemCategory[],
) {
  const [state, setState] = useState(() => initialFurnitureGroups(remembered()))
  const [lastQuery, setLastQuery] = useState(query)
  if (lastQuery !== query) {
    setLastQuery(query)
    setState(searchChanged)
  }
  const searching = query.trim() === '' ? null : matched

  useEffect(() => {
    try {
      visitStorage()?.setItem(FURNITURE_GROUPS_KEY, JSON.stringify(state.open))
    } catch {
      // Not remembered for the visit; the list still works.
    }
  }, [state.open])

  const toggle = useCallback(
    (id: ItemCategory) =>
      setState((now) => furnitureGroupToggled(now, id, searching)),
    [searching],
  )
  return { openGroups: openFurnitureGroups(state, searching), toggle }
}
