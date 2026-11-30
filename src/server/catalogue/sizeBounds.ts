// Sane sizes per kind (owner, 2026-11-30): a side a feed writes out of its kind's bounds is
// taken as not stated, and the import counts such products. Kondela writes some corner sofas
// 20-34 cm wide; a planner must never get such a size as "fits".
import type { CatalogueKind } from '#/domain'
import type { CatalogueSizes } from './productSizes'

type Range = readonly [min: number, max: number]
export interface SideBounds {
  width: Range
  depth: Range
  height: Range
}

/** In mm, generous: they catch a wrong unit or a part's size, not an unusual product. */
const SEATING_BIG: SideBounds = {
  width: [1200, 5500],
  depth: [600, 4000],
  height: [300, 1500],
}
const BED: SideBounds = {
  width: [700, 2600],
  depth: [1500, 2800],
  height: [100, 2200],
}
const TABLE: SideBounds = {
  width: [400, 4000],
  depth: [400, 2000],
  height: [400, 1200],
}
const CABINET: SideBounds = {
  width: [200, 4000],
  depth: [150, 1000],
  height: [200, 2800],
}
const LAMP: SideBounds = {
  width: [50, 2000],
  depth: [50, 2000],
  height: [50, 3000],
}

export const SIZE_BOUNDS: Readonly<Record<CatalogueKind, SideBounds>> = {
  sofa: { width: [600, 4500], depth: [400, 2500], height: [300, 1500] },
  sofa_bed: { width: [600, 4500], depth: [400, 2500], height: [300, 1500] },
  sofa_corner: SEATING_BIG,
  sofa_u: SEATING_BIG,
  armchair: { width: [400, 1600], depth: [400, 1800], height: [400, 1600] },
  pouf: { width: [250, 1500], depth: [250, 1500], height: [150, 700] },
  bench: { width: [300, 3000], depth: [200, 900], height: [300, 1200] },
  chair: { width: [300, 900], depth: [300, 900], height: [400, 1300] },
  bar_stool: { width: [250, 800], depth: [250, 800], height: [500, 1300] },
  office_chair: { width: [400, 1000], depth: [400, 1000], height: [700, 1500] },
  bed: BED,
  bed_single: BED,
  table: TABLE,
  table_round: TABLE,
  coffee_table: { width: [250, 2000], depth: [250, 1500], height: [150, 800] },
  desk: { width: [500, 3000], depth: [300, 1200], height: [500, 1300] },
  nightstand: { width: [200, 1000], depth: [200, 700], height: [200, 1000] },
  wardrobe: { width: [300, 4500], depth: [300, 1000], height: [600, 2900] },
  dresser: CABINET,
  sideboard: CABINET,
  tv_stand: { width: [400, 3500], depth: [200, 800], height: [150, 1500] },
  shoe_cabinet: CABINET,
  bathroom_cabinet: CABINET,
  bookshelf: { width: [200, 3500], depth: [100, 800], height: [200, 2900] },
  shelf: { width: [200, 3500], depth: [80, 800], height: [50, 2900] },
  mirror: { width: [150, 2500], depth: [5, 300], height: [150, 2500] },
  rug: { width: [300, 6000], depth: [300, 8000], height: [1, 100] },
  ceiling_lamp: LAMP,
  pendant_lamp: LAMP,
  floor_lamp: { width: [100, 2000], depth: [100, 2000], height: [500, 3000] },
  table_lamp: { width: [50, 800], depth: [50, 800], height: [100, 1200] },
}

const SIDES = ['width', 'depth', 'height'] as const

/** The sizes with every side out of its kind's bounds taken as not stated, and whether any was. */
export function withinBounds(
  kind: string,
  sizes: CatalogueSizes,
): { sizes: CatalogueSizes; outOfBounds: boolean } {
  const bounds = (SIZE_BOUNDS as Partial<Record<string, SideBounds>>)[kind]
  if (!bounds) return { sizes, outOfBounds: false }
  const kept: CatalogueSizes = { ...sizes, sources: { ...sizes.sources } }
  let outOfBounds = false
  for (const side of SIDES) {
    const value = kept[side]
    if (value === null) continue
    const [min, max] = bounds[side]
    if (value >= min && value <= max) continue
    kept[side] = null
    delete kept.sources[side]
    outOfBounds = true
  }
  return { sizes: kept, outOfBounds }
}
