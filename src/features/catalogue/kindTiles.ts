// The tiles of "What are you furnishing?" on the page `/catalog`: the kinds people look for most
// first, every kind of the catalogue on request; each named as the furniture list names it, with
// a small footprint drawn to its usual proportions.
import { CATALOGUE_KINDS } from '#/domain'
import { CATALOGUE } from '#/features/editor/items/catalogue'
import type { CatalogueKind } from './catalogSearch'

export const PRIMARY_KINDS: readonly CatalogueKind[] = [
  'sofa',
  'bed',
  'table',
  'chair',
  'armchair',
  'wardrobe',
  'bookshelf',
  'coffee_table',
]

/** The kinds shown: the usual ones, or all of them (also when the chosen kind is not a usual one). */
export function tileKinds(
  selected: CatalogueKind,
  showAll: boolean,
): readonly CatalogueKind[] {
  if (!showAll && PRIMARY_KINDS.includes(selected)) return PRIMARY_KINDS
  return [
    ...PRIMARY_KINDS,
    ...CATALOGUE_KINDS.filter((kind) => !PRIMARY_KINDS.includes(kind)),
  ]
}

const entryOf = (kind: string) => CATALOGUE.find((entry) => entry.kind === kind)

/** The kind's name in the current language. */
export const kindLabel = (kind: CatalogueKind): string =>
  entryOf(kind)?.label() ?? kind

/** The footprint's box in a 40 × 24 glyph: at most 36 × 20, at least 4 on a side. */
const MAX_W = 36
const MAX_H = 20
const MIN_SIDE = 4
/** The shorter side of a small thing is drawn at least this long. */
const SMALLEST = 8

export function kindGlyph(kind: CatalogueKind): {
  width: number
  height: number
  isRound: boolean
} {
  const entry = entryOf(kind)
  const width = entry?.width ?? 1000
  const depth = entry?.depth ?? 1000
  // The scale of the largest kinds (a corner sofa, a double bed) fills the box.
  const scale = Math.min(MAX_W / 2800, MAX_H / 2200)
  // Small things (a chair, a lamp) are drawn larger, so that they read as a shape, not a dot;
  // never past the box.
  const grow = Math.max(1, SMALLEST / (Math.min(width, depth) * scale))
  const fit = Math.min(grow, MAX_W / (width * scale), MAX_H / (depth * scale))
  return {
    width: Math.max(MIN_SIDE, Math.round(width * scale * fit)),
    height: Math.max(MIN_SIDE, Math.round(depth * scale * fit)),
    isRound: entry?.shape?.kind === 'ellipse',
  }
}
