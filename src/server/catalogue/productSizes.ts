// The size of a catalogue product, side by side from the best source that gives it: the feed's
// own fields, then the product's page, then the feed's description. Unlike one page read whole,
// sides here may come from different sources (Bonami's width from the feed, its depth from the
// page); each side keeps its own. See docs/superpowers/specs/2026-11-27-catalogue-data-design.md.
import { sizesFromText } from '#/server/products/sizes'
import type { FeedProduct } from './types'

export type SizeSource = 'feed' | 'page' | 'text'
export type Side = 'width' | 'depth' | 'height'

export interface CatalogueSizes {
  width: number | null
  depth: number | null
  height: number | null
  sources: Partial<Record<Side, SizeSource>>
}

type Sides = { width?: number; depth?: number; height?: number }
type PageSides = Sides & { length?: number }

const SIDES: readonly Side[] = ['width', 'depth', 'height']

/**
 * Kinds whose two sides on the floor a shop gives in no fixed order (a bed's width and length,
 * a table's): the larger one goes to the side named here, as in the editor's presets.
 */
export const LONG_SIDE: Partial<Record<string, 'width' | 'depth'>> = {
  bed: 'depth',
  bed_single: 'depth',
  table: 'width',
  table_round: 'width',
  desk: 'width',
  coffee_table: 'width',
  rug: 'width',
}

/** Kinds that are round: as deep as they are wide when only one of the two is known. */
const ROUND = new Set(['table_round'])

/** Things that hang: their sides on the floor do not matter for whether they fit. */
const HANGING = new Set(['pendant_lamp', 'ceiling_lamp', 'mirror'])

/** The sides a kind needs to be placed and checked: all three for what stands, the height for what hangs. */
export function neededSides(kind: string): Side[] {
  return HANGING.has(kind) ? ['height'] : [...SIDES]
}

/** What the feed's fields say. Google's length is a side on the floor only for the kinds that have no front. */
function fromFeed(kind: string, fields: FeedProduct['fields']): Sides {
  const sides: Sides = {}
  if (fields.width !== undefined) sides.width = fields.width
  if (fields.height !== undefined) sides.height = fields.height
  const depth =
    fields.depth ?? (LONG_SIDE[kind] !== undefined ? fields.length : undefined)
  if (depth !== undefined) sides.depth = depth
  return sides
}

/** What the page says; its length is a side on the floor only for the kinds that have no front. */
function fromPage(kind: string, page: PageSides | null): Sides {
  if (!page) return {}
  const { length, ...sides } = page
  if (sides.depth === undefined && length !== undefined && LONG_SIDE[kind])
    sides.depth = length
  return sides
}

export function mergeSizes(
  kind: string,
  product: FeedProduct,
  page: PageSides | null,
): CatalogueSizes {
  const sizes: CatalogueSizes = {
    width: null,
    depth: null,
    height: null,
    sources: {},
  }
  const sources: Array<[SizeSource, () => Sides]> = [
    ['feed', () => fromFeed(kind, product.fields)],
    ['page', () => fromPage(kind, page)],
    ['text', () => sizesFromText(product.description)],
  ]
  for (const [source, read] of sources) {
    if (SIDES.every((side) => sizes[side] !== null)) break
    const sides = read()
    for (const side of SIDES) {
      const value = sides[side]
      if (sizes[side] !== null || value === undefined) continue
      sizes[side] = Math.round(value)
      sizes.sources[side] = source
    }
  }

  if (ROUND.has(kind)) {
    if (sizes.width === null && sizes.depth !== null) {
      sizes.width = sizes.depth
      sizes.sources.width = sizes.sources.depth
    } else if (sizes.depth === null && sizes.width !== null) {
      sizes.depth = sizes.width
      sizes.sources.depth = sizes.sources.width
    }
  }
  const long = LONG_SIDE[kind]
  if (long && (sizes.width === null) !== (sizes.depth === null)) {
    // One side on the floor of a bed or a table, and no way to tell whether it is the long one:
    // neither is kept, so that the page or a later feed can say.
    for (const side of ['width', 'depth'] as const) {
      sizes[side] = null
      delete sizes.sources[side]
    }
  }
  if (long) {
    const short = long === 'width' ? 'depth' : 'width'
    const [longer, shorter] = [sizes[long], sizes[short]]
    if (longer !== null && shorter !== null && longer < shorter) {
      const source = sizes.sources[long]
      sizes[long] = shorter
      sizes.sources[long] = sizes.sources[short]
      sizes[short] = longer
      sizes.sources[short] = source
    }
  }
  return sizes
}

/** The sides a kind needs that no source gave. */
export function missingSides(kind: string, sizes: CatalogueSizes): Side[] {
  return neededSides(kind).filter((side) => sizes[side] === null)
}
