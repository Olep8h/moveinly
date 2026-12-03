// The kinds of the page `/catalog`, as a list grouped by room (review 2026-11-30, 1.1), each
// named as the furniture list names it.
import { CATALOGUE } from '#/features/editor/items/catalogue'
import { m } from '#/paraglide/messages'
import type { CatalogueKind } from '#/domain'

export type KindGroupId =
  'living' | 'bedroom' | 'dining' | 'study' | 'hall-bath' | 'lighting'

export const KIND_GROUPS: ReadonlyArray<{
  id: KindGroupId
  kinds: readonly CatalogueKind[]
}> = [
  {
    id: 'living',
    kinds: [
      'sofa',
      'sofa_corner',
      'sofa_u',
      'sofa_bed',
      'armchair',
      'pouf',
      'coffee_table',
      'tv_stand',
      'bookshelf',
      'shelf',
      'rug',
    ],
  },
  {
    id: 'bedroom',
    kinds: ['bed', 'bed_single', 'wardrobe', 'nightstand', 'dresser'],
  },
  {
    id: 'dining',
    kinds: ['table', 'table_round', 'chair', 'bar_stool', 'bench', 'sideboard'],
  },
  { id: 'study', kinds: ['desk', 'office_chair'] },
  { id: 'hall-bath', kinds: ['shoe_cabinet', 'mirror', 'bathroom_cabinet'] },
  {
    id: 'lighting',
    kinds: ['ceiling_lamp', 'pendant_lamp', 'floor_lamp', 'table_lamp'],
  },
]

const GROUP_NAMES: Record<KindGroupId, () => string> = {
  living: m.catalog_group_living,
  bedroom: m.catalog_group_bedroom,
  dining: m.catalog_group_dining,
  study: m.catalog_group_study,
  'hall-bath': m.catalog_group_hall_bath,
  lighting: m.catalog_group_lighting,
}

/** The room's name in the current language. */
export const groupName = (id: KindGroupId): string => GROUP_NAMES[id]()

/** The kind's name in the current language. */
export const kindLabel = (kind: CatalogueKind): string =>
  CATALOGUE.find((entry) => entry.kind === kind)?.label() ?? kind

/** The room group a kind is listed in. */
export function groupOfKind(kind: CatalogueKind): KindGroupId {
  const group = KIND_GROUPS.find((entry) => entry.kinds.includes(kind))
  // Every kind is in a group (kindGroups.test.ts).
  return group?.id ?? KIND_GROUPS[0].id
}
