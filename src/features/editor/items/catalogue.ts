import { m } from '#/paraglide/messages'
import type { ItemTemplate } from '../state/editorStore'

/** Message functions take the locale to render in as an option: `label({}, { locale: 'cs' })`. */
type Label = (
  inputs?: Record<string, never>,
  options?: { locale?: 'en' | 'cs' },
) => string

export type ItemCategory =
  'living' | 'bedroom' | 'dining' | 'work' | 'bathroom' | 'other'

/**
 * A piece of furniture the user can add: typical sizes in millimetres, which are then adjusted
 * to the real thing. Colours are from the item palette (`palette.ts`).
 */
export interface CatalogueEntry extends Omit<ItemTemplate, 'name'> {
  category: ItemCategory
  label: Label
  /** Other words people search by, in either language: synonyms, and the general word for a specific thing. */
  keywords?: string
}

export const ITEM_CATEGORIES: ReadonlyArray<{
  id: ItemCategory
  label: Label
}> = [
  { id: 'living', label: m.editor_category_living },
  { id: 'bedroom', label: m.editor_category_bedroom },
  { id: 'dining', label: m.editor_category_dining },
  { id: 'work', label: m.editor_category_work },
  { id: 'bathroom', label: m.editor_category_bathroom },
  { id: 'other', label: m.editor_category_other },
]

export const CATALOGUE: ReadonlyArray<CatalogueEntry> = [
  {
    kind: 'sofa',
    keywords: 'couch settee gauč sedačka',
    category: 'living',
    label: m.editor_item_sofa,
    width: 2200,
    depth: 950,
    height: 850,
    color: '#fbc1b8',
  },
  {
    kind: 'sofa_corner',
    keywords: 'couch settee gauč sedačka rohová l',
    category: 'living',
    label: m.editor_item_sofa_corner,
    width: 2600,
    depth: 1700,
    height: 850,
    color: '#fbc1b8',
    shape: { kind: 'l', cutWidth: 1650, cutDepth: 800, cutSide: 'right' },
  },
  {
    kind: 'sofa_small',
    keywords: 'couch loveseat gauč sedačka',
    category: 'living',
    label: m.editor_item_sofa_small,
    width: 1600,
    depth: 900,
    height: 850,
    color: '#fbc1b8',
  },
  {
    kind: 'armchair',
    keywords: 'chair fotel',
    category: 'living',
    label: m.editor_item_armchair,
    width: 850,
    depth: 850,
    height: 900,
    color: '#fbc1b8',
  },
  {
    kind: 'coffee_table',
    keywords: 'stolek',
    category: 'living',
    label: m.editor_item_coffee_table,
    width: 1100,
    depth: 600,
    height: 450,
    // What is lower than the top can stand under it.
    clearanceUnder: 400,
    color: '#e0cdbf',
  },
  {
    kind: 'tv_stand',
    keywords: 'television televize',
    category: 'living',
    label: m.editor_item_tv_stand,
    width: 1600,
    depth: 400,
    height: 500,
    color: '#e0cdbf',
  },
  {
    kind: 'bookshelf',
    keywords: 'shelf police regál',
    category: 'living',
    label: m.editor_item_bookshelf,
    width: 800,
    depth: 300,
    height: 2000,
    color: '#f3d691',
  },
  {
    kind: 'rug',
    keywords: 'carpet',
    category: 'living',
    label: m.editor_item_rug,
    width: 2000,
    depth: 1400,
    height: 10,
    color: '#d3d4e8',
  },
  {
    kind: 'bed',
    keywords: 'postel',
    category: 'bedroom',
    label: m.editor_item_bed,
    width: 1600,
    depth: 2000,
    height: 450,
    color: '#cfe6fa',
  },
  {
    kind: 'bed_single',
    keywords: 'postel bed',
    category: 'bedroom',
    label: m.editor_item_bed_single,
    width: 900,
    depth: 2000,
    height: 450,
    color: '#cfe6fa',
  },
  {
    kind: 'crib',
    keywords: 'postel bed baby crib',
    category: 'bedroom',
    label: m.editor_item_crib,
    width: 700,
    depth: 1300,
    height: 900,
    color: '#cfe6fa',
  },
  {
    kind: 'nightstand',
    keywords: 'bedside table',
    category: 'bedroom',
    label: m.editor_item_nightstand,
    width: 450,
    depth: 400,
    height: 550,
    color: '#e0cdbf',
  },
  {
    kind: 'wardrobe',
    keywords: 'closet skříň',
    category: 'bedroom',
    label: m.editor_item_wardrobe,
    width: 1500,
    depth: 600,
    height: 2200,
    color: '#ffe0a0',
  },
  {
    kind: 'dresser',
    keywords: 'chest drawers skříňka',
    category: 'bedroom',
    label: m.editor_item_dresser,
    width: 1000,
    depth: 450,
    height: 850,
    color: '#f3d691',
  },
  {
    kind: 'table',
    category: 'dining',
    label: m.editor_item_table,
    width: 1400,
    depth: 800,
    height: 750,
    // What is lower than the top can stand under it.
    clearanceUnder: 700,
    color: '#e0cdbf',
  },
  {
    kind: 'table_round',
    keywords: 'dining jídelní circle',
    category: 'dining',
    label: m.editor_item_table_round,
    width: 1100,
    depth: 1100,
    height: 750,
    // What is lower than the top can stand under it.
    clearanceUnder: 700,
    color: '#e0cdbf',
    shape: { kind: 'ellipse' },
  },
  {
    kind: 'chair',
    category: 'dining',
    label: m.editor_item_chair,
    width: 450,
    depth: 500,
    height: 850,
    // The seat goes under a table; the back stays behind it.
    seatHeight: 470,
    color: '#e0cdbf',
  },
  {
    kind: 'counter',
    keywords: 'kitchen cabinet',
    category: 'dining',
    label: m.editor_item_counter,
    width: 1200,
    depth: 600,
    height: 900,
    color: '#e5e3e0',
  },
  {
    kind: 'fridge',
    keywords: 'refrigerator lednička chladnička',
    category: 'dining',
    label: m.editor_item_fridge,
    width: 600,
    depth: 650,
    height: 1850,
    color: '#e5e3e0',
  },
  {
    kind: 'cooker',
    keywords: 'stove oven trouba',
    category: 'dining',
    label: m.editor_item_cooker,
    width: 600,
    depth: 600,
    height: 850,
    color: '#e5e3e0',
  },
  {
    kind: 'dishwasher',
    category: 'dining',
    label: m.editor_item_dishwasher,
    width: 600,
    depth: 600,
    height: 850,
    color: '#e5e3e0',
  },
  {
    kind: 'desk',
    keywords: 'table stůl',
    category: 'work',
    label: m.editor_item_desk,
    width: 1400,
    depth: 700,
    height: 750,
    // What is lower than the top can stand under it.
    clearanceUnder: 700,
    color: '#e0cdbf',
  },
  {
    kind: 'desk_corner',
    keywords: 'table stůl l',
    category: 'work',
    label: m.editor_item_desk_corner,
    width: 1600,
    depth: 1400,
    height: 750,
    // What is lower than the top can stand under it.
    clearanceUnder: 700,
    color: '#e0cdbf',
    shape: { kind: 'l', cutWidth: 900, cutDepth: 700, cutSide: 'left' },
  },
  {
    kind: 'office_chair',
    category: 'work',
    label: m.editor_item_office_chair,
    width: 600,
    depth: 600,
    height: 1000,
    // The seat goes under a table; the back stays behind it.
    seatHeight: 470,
    color: '#d3d4e8',
  },
  {
    kind: 'shelf',
    keywords: 'police bookcase',
    category: 'work',
    label: m.editor_item_shelf,
    width: 800,
    depth: 400,
    height: 1800,
    color: '#f3d691',
  },
  {
    kind: 'bathtub',
    keywords: 'bath',
    category: 'bathroom',
    label: m.editor_item_bathtub,
    width: 1700,
    depth: 750,
    height: 600,
    color: '#ffffff',
  },
  {
    kind: 'shower',
    category: 'bathroom',
    label: m.editor_item_shower,
    width: 900,
    depth: 900,
    height: 2000,
    color: '#ffffff',
  },
  {
    kind: 'toilet',
    keywords: 'wc záchod',
    category: 'bathroom',
    label: m.editor_item_toilet,
    width: 400,
    depth: 650,
    height: 800,
    color: '#ffffff',
  },
  {
    kind: 'washbasin',
    keywords: 'sink basin',
    category: 'bathroom',
    label: m.editor_item_washbasin,
    width: 600,
    depth: 450,
    height: 850,
    color: '#ffffff',
  },
  {
    kind: 'washing_machine',
    category: 'bathroom',
    label: m.editor_item_washing_machine,
    width: 600,
    depth: 600,
    height: 850,
    color: '#e5e3e0',
  },
  {
    kind: 'plant',
    keywords: 'květina flower',
    category: 'other',
    label: m.editor_item_plant,
    width: 400,
    depth: 400,
    height: 1200,
    color: '#e5e3e0',
  },
  {
    kind: 'generic',
    keywords: 'box other',
    category: 'other',
    label: m.editor_item_generic,
    width: 1000,
    depth: 600,
    height: 800,
    color: '#e5e3e0',
  },
]

/** Lower case, without diacritics: "Židle" is found by typing "zidle". */
function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/**
 * Entries whose name contains every word of the query, in the order of the catalogue.
 * Names are matched in both languages of the app, so "sofa" works in the Czech interface too,
 * and so are the entry's keywords ("couch", "postel" for every kind of bed).
 * An empty query returns everything.
 */
export function searchCatalogue(
  entries: ReadonlyArray<CatalogueEntry>,
  query: string,
): CatalogueEntry[] {
  const words = normalise(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return [...entries]
  return entries.filter((entry) => {
    const names = normalise(
      `${entry.label({}, { locale: 'en' })} ${entry.label({}, { locale: 'cs' })} ${entry.keywords ?? ''}`,
    )
    return words.every((word) => names.includes(word))
  })
}

/** What `addItem` needs for an entry: the name is its label in the current language. */
export function templateOf(entry: CatalogueEntry): ItemTemplate {
  const { category: _category, keywords: _keywords, label, ...sizes } = entry
  return { ...sizes, name: label() }
}
