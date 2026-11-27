// What the model is asked for each style: four English phrasings with the product's kind, whose
// text embeddings are averaged per style (owner, 2026-11-27). See
// docs/superpowers/specs/2026-11-27-product-style-tags-design.md.
import type { StyleId } from '#/domain'

export const STYLE_NAMES: Record<StyleId, string> = {
  scandinavian: 'Scandinavian',
  japandi: 'Japandi',
  minimal: 'minimalist',
  'mid-century': 'mid-century modern',
  industrial: 'industrial',
  boho: 'bohemian',
  classic: 'classic',
  rustic: 'rustic',
}

/** The noun for each of our kinds that a shop's product can have. */
export const KIND_NOUN: Record<string, string> = {
  sofa: 'sofa',
  sofa_small: 'small sofa',
  sofa_bed: 'sofa bed',
  sofa_corner: 'corner sofa',
  sofa_u: 'U-shaped sofa',
  armchair: 'armchair',
  bed: 'bed',
  bed_single: 'single bed',
  table: 'dining table',
  table_round: 'round dining table',
  coffee_table: 'coffee table',
  nightstand: 'nightstand',
  desk: 'desk',
  chair: 'dining chair',
  bar_stool: 'bar stool',
  office_chair: 'office chair',
  wardrobe: 'wardrobe',
  sideboard: 'sideboard',
  dresser: 'chest of drawers',
  bookshelf: 'bookshelf',
  shelf: 'wall shelf',
  tv_stand: 'TV stand',
  shoe_cabinet: 'shoe cabinet',
  bathroom_cabinet: 'bathroom cabinet',
  pouf: 'pouf',
  bench: 'bench',
  pendant_lamp: 'pendant lamp',
  ceiling_lamp: 'ceiling lamp',
  floor_lamp: 'floor lamp',
  table_lamp: 'table lamp',
  mirror: 'mirror',
  rug: 'rug',
}

const TEMPLATES = [
  (style: string, noun: string) => `a ${style} style ${noun}`,
  (style: string, noun: string) => `a ${noun} in a ${style} interior`,
  (style: string, noun: string) => `${style} ${noun}`,
  (style: string, noun: string) => `a photo of a ${style} ${noun}`,
]

export function promptsFor(style: StyleId, kind: string): string[] {
  const noun = KIND_NOUN[kind] ?? 'piece of furniture'
  return TEMPLATES.map((template) => template(STYLE_NAMES[style], noun))
}
