// Which room groups of the kinds list on `/catalog` are open (owner, 2026-12-01): on a first
// visit only the current kind's; the ones a person opened are remembered for the visit
// (`sessionStorage`, this tab only), and the current kind's group is always open on arrival.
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

/** The groups open on arrival: the remembered ones and the current kind's. */
export const initialOpenGroups = (
  kind: CatalogueKind,
  remembered: readonly KindGroupId[] | null,
): KindGroupId[] => inRoomOrder([...(remembered ?? []), groupOfKind(kind)])

/** The same list when the group is open already. */
export const withGroupOpen = <T extends readonly KindGroupId[]>(
  open: T,
  id: KindGroupId,
): T | KindGroupId[] => (open.includes(id) ? open : inRoomOrder([...open, id]))

/** The group opened, or closed when it was open. */
export const toggledGroup = (
  open: readonly KindGroupId[],
  id: KindGroupId,
): KindGroupId[] =>
  open.includes(id)
    ? open.filter((other) => other !== id)
    : inRoomOrder([...open, id])
