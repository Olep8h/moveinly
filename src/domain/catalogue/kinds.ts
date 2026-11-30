// Which catalogue kinds a stand-in of an item kind searches (C4). The catalogue's kinds are the
// item kinds its rules give (`src/server/catalogue/kinds.ts`; a test there checks this list).
// A sofa also searches sofa beds: the place is the same, and a sofa bed is a sofa by day.

export const CATALOGUE_KINDS = [
  'armchair',
  'bar_stool',
  'bathroom_cabinet',
  'bed',
  'bed_single',
  'bench',
  'bookshelf',
  'ceiling_lamp',
  'chair',
  'coffee_table',
  'desk',
  'dresser',
  'floor_lamp',
  'mirror',
  'nightstand',
  'office_chair',
  'pendant_lamp',
  'pouf',
  'rug',
  'shelf',
  'shoe_cabinet',
  'sideboard',
  'sofa',
  'sofa_bed',
  'sofa_corner',
  'sofa_u',
  'table',
  'table_lamp',
  'table_round',
  'tv_stand',
  'wardrobe',
] as const

export type CatalogueKind = (typeof CATALOGUE_KINDS)[number]

const ALSO: Readonly<Record<string, readonly string[]>> = {
  sofa: ['sofa', 'sofa_bed'],
}

/** The catalogue kinds to search for an item of this kind; empty when the catalogue has none. */
export function catalogueKindsFor(itemKind: string): string[] {
  if (Object.hasOwn(ALSO, itemKind)) return [...ALSO[itemKind]]
  return (CATALOGUE_KINDS as readonly string[]).includes(itemKind)
    ? [itemKind]
    : []
}
