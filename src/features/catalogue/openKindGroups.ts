// Which room groups of the kinds list on `/catalog` are open (owner, 2026-12-01): on a first
// visit only the current kind's; the ones a person opened are remembered for the visit
// (`sessionStorage`, this tab only), not the ones opened by themselves because their kind was
// shown; the current kind's group is always open on arrival.
import { z } from 'zod'
import { KIND_GROUPS, groupOfKind } from './kindGroups'
import type { CatalogueKind } from '#/domain'
import type { KindGroupId } from './kindGroups'

export const OPEN_GROUPS_KEY = 'moveinly:catalog-open-groups'

const GROUP_IDS = KIND_GROUPS.map((group) => group.id)

const storedSchema = z
  .array(z.enum(GROUP_IDS as [KindGroupId, ...KindGroupId[]]))
  .max(GROUP_IDS.length * 2)

/** The groups in room order, each once. */
const inRoomOrder = (ids: Iterable<KindGroupId>): KindGroupId[] => {
  const set = new Set(ids)
  return GROUP_IDS.filter((id) => set.has(id))
}

/** The remembered groups from storage; null for nothing stored or anything but known groups. */
export function readOpenGroups(raw: string | null): KindGroupId[] | null {
  if (raw === null || raw === '') return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  const result = storedSchema.safeParse(parsed)
  return result.success ? inRoomOrder(result.data) : null
}

/**
 * The groups shown open, and the ones the person opened (`remembered`, kept for the visit): a
 * group opened by itself, because its kind is shown, is open but not remembered.
 */
export interface KindGroupsState {
  open: KindGroupId[]
  remembered: KindGroupId[]
}

/** On arrival: the remembered groups and the current kind's are open. */
export const initialKindGroups = (
  kind: CatalogueKind,
  remembered: readonly KindGroupId[] | null,
): KindGroupsState => ({
  open: inRoomOrder([...(remembered ?? []), groupOfKind(kind)]),
  remembered: inRoomOrder(remembered ?? []),
})

/** Another kind is shown (a link, Back, the product sheet): its group opens, not remembered. */
export const kindShown = (
  state: KindGroupsState,
  kind: CatalogueKind,
): KindGroupsState => {
  const id = groupOfKind(kind)
  return state.open.includes(id)
    ? state
    : { ...state, open: inRoomOrder([...state.open, id]) }
}

/** The person opened the group, or closed it when it was open: shown and remembered so. */
export const groupToggled = (
  state: KindGroupsState,
  id: KindGroupId,
): KindGroupsState => {
  const without = (ids: readonly KindGroupId[]) =>
    ids.filter((other) => other !== id)
  return state.open.includes(id)
    ? { open: without(state.open), remembered: without(state.remembered) }
    : {
        open: inRoomOrder([...state.open, id]),
        remembered: inRoomOrder([...state.remembered, id]),
      }
}
