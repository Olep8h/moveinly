// The kinds of the page `/catalog`, as a list grouped by room (review 2026-11-30, 1.1): the
// furniture list's own rooms, names and order (owner, 2026-12-03: one list), with only the kinds the
// shops sell (`CATALOGUE_KINDS`) and only the rooms that have one.
import { CATALOGUE_KINDS } from '#/domain'
import { CATALOGUE, ITEM_CATEGORIES } from '#/features/editor/items/catalogue'
import type { ItemCategory } from '#/features/editor/items/catalogue'
import type { CatalogueKind } from '#/domain'

export type KindGroupId = ItemCategory

const SOLD = new Set<string>(CATALOGUE_KINDS)

export const KIND_GROUPS: ReadonlyArray<{
  id: KindGroupId
  kinds: readonly CatalogueKind[]
}> = ITEM_CATEGORIES.map((category) => ({
  id: category.id,
  kinds: CATALOGUE.filter(
    (entry) => entry.category === category.id && SOLD.has(entry.kind),
  ).map((entry) => entry.kind as CatalogueKind),
})).filter((group) => group.kinds.length > 0)

/** The room's name in the current language. */
export const groupName = (id: KindGroupId): string =>
  ITEM_CATEGORIES.find((category) => category.id === id)?.label() ?? id

/** The kind's name in the current language. */
export const kindLabel = (kind: CatalogueKind): string =>
  CATALOGUE.find((entry) => entry.kind === kind)?.label() ?? kind

/** The room group a kind is listed in. */
export function groupOfKind(kind: CatalogueKind): KindGroupId {
  const group = KIND_GROUPS.find((entry) => entry.kinds.includes(kind))
  // Every kind is in a group (kindGroups.test.ts).
  return group?.id ?? KIND_GROUPS[0].id
}
