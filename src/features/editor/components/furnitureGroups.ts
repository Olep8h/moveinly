// Which rooms of the furniture list (the left panel's "Furniture" tab) are open (owner,
// 2026-12-03): the living room alone on a first visit, then what the person opened and closed,
// remembered for the visit like the tab (`sessionStorage`). A search opens every room with a match
// and hides the others; a room closed during it stays closed until the search changes, and
// clearing it gives back the rooms as the person left them.
import { z } from 'zod'
import { ITEM_CATEGORIES } from '../items/catalogue'
import type { ItemCategory } from '../items/catalogue'

export const FURNITURE_GROUPS_KEY = 'moveinly:editor:furniture-open-groups'

const IDS = ITEM_CATEGORIES.map((category) => category.id)

const storedSchema = z
  .array(z.enum(IDS as [ItemCategory, ...ItemCategory[]]))
  .max(IDS.length * 2)

/** The rooms in the list's order, each once. */
const inListOrder = (ids: Iterable<ItemCategory>): ItemCategory[] => {
  const set = new Set(ids)
  return IDS.filter((id) => set.has(id))
}

export interface FurnitureGroupsState {
  /** The rooms the person has open (remembered for the visit). */
  open: ItemCategory[]
  /** Rooms the person closed during the current search. */
  closedInSearch: ItemCategory[]
}

/** The remembered rooms from storage; null for nothing stored or anything but known rooms. */
export function readFurnitureGroups(raw: string | null): ItemCategory[] | null {
  if (raw === null || raw === '') return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  const result = storedSchema.safeParse(parsed)
  return result.success ? inListOrder(result.data) : null
}

/** On arrival: the remembered rooms, or the living room alone. */
export const initialFurnitureGroups = (
  remembered: readonly ItemCategory[] | null,
): FurnitureGroupsState => ({
  open: remembered === null ? ['living'] : inListOrder(remembered),
  closedInSearch: [],
})

/** The rooms shown open: while searching (`matched` not null) every room with a match. */
export function openFurnitureGroups(
  state: FurnitureGroupsState,
  matched: readonly ItemCategory[] | null,
): ItemCategory[] {
  if (matched === null) return state.open
  return inListOrder(matched.filter((id) => !state.closedInSearch.includes(id)))
}

/** The person pressed a room's heading; while searching it changes the search's rooms only. */
export function furnitureGroupToggled(
  state: FurnitureGroupsState,
  id: ItemCategory,
  matched: readonly ItemCategory[] | null,
): FurnitureGroupsState {
  const toggle = (ids: readonly ItemCategory[]) =>
    ids.includes(id)
      ? ids.filter((other) => other !== id)
      : inListOrder([...ids, id])
  return matched === null
    ? { ...state, open: toggle(state.open) }
    : { ...state, closedInSearch: toggle(state.closedInSearch) }
}

/** The search changed (or was cleared): a room closed during it opens again. */
export const searchChanged = (
  state: FurnitureGroupsState,
): FurnitureGroupsState =>
  state.closedInSearch.length === 0 ? state : { ...state, closedInSearch: [] }
