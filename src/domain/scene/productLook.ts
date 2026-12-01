// How an item looks in 3D when its product came from the catalogue: a colour for the product's
// palette and a finish for its materials (the B6 tags, kept on the product since schema
// version 7). The finish is only a name: the viewer decides what it means to the light.
import type { Item, Product } from '../plan/schema'
import type { MaterialId, PaletteId } from '../taste/styles'

/** The surfaces the 3D view tells apart. `plain` is what an item without a known material has. */
export const SURFACE_FINISHES = [
  'plain',
  'wood',
  'fabric',
  'leather',
  'metal',
  'stone',
] as const
export type SurfaceFinish = (typeof SURFACE_FINISHES)[number]

/**
 * One colour for each palette, as #rrggbb: furniture colours that stay within the warm paper of
 * docs/DESIGN.md (a cream white, a warm grey, the system's mocha, a warm charcoal, a muted coral).
 */
export const PALETTE_COLORS: Readonly<Record<PaletteId, string>> = {
  light: '#efe9df',
  neutral: '#b9b2a8',
  warm: '#b18164',
  dark: '#4a4440',
  colourful: '#e07a5f',
}

/** The finish of each material. Rattan is a plant, worked like wood; brick and plaster are matt like stone. */
const FINISH_OF: Readonly<Record<MaterialId, SurfaceFinish>> = {
  'light-wood': 'wood',
  'dark-wood': 'wood',
  wood: 'wood',
  rattan: 'wood',
  fabric: 'fabric',
  leather: 'leather',
  metal: 'metal',
  stone: 'stone',
  brick: 'stone',
  plaster: 'stone',
}

/**
 * Which material is what one sees when a product has several: the cover before the frame, the
 * board before the legs. Metal comes last because it is most often the legs or a frame.
 */
const SEEN_FIRST: readonly MaterialId[] = [
  'leather',
  'fabric',
  'rattan',
  'light-wood',
  'dark-wood',
  'wood',
  'stone',
  'brick',
  'plaster',
  'metal',
]

/** The finish of a product made of these materials; `plain` when none is known. */
export function finishOf(
  materials: ReadonlyArray<MaterialId> | undefined,
): SurfaceFinish {
  const seen = SEEN_FIRST.find((id) => materials?.includes(id))
  return seen === undefined ? 'plain' : FINISH_OF[seen]
}

export interface ItemLook {
  /** #rrggbb */
  color: string
  finish: SurfaceFinish
}

/**
 * How an item is shown in 3D: in its product's palette and finish when the catalogue said them,
 * otherwise in its own colour, plain. Neither changes the item on the plan.
 */
export function itemLook(item: Item, product: Product | undefined): ItemLook {
  return {
    color:
      product?.palette === undefined
        ? item.color
        : PALETTE_COLORS[product.palette],
    finish: finishOf(product?.materials),
  }
}
