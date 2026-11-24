// The tags a taste profile is made of. Quiz photos carry them now; catalogue products will carry the same ones.

export const STYLE_IDS = [
  'scandinavian',
  'japandi',
  'minimal',
  'mid-century',
  'industrial',
  'boho',
  'classic',
  'rustic',
] as const
export type StyleId = (typeof STYLE_IDS)[number]

export const PALETTE_IDS = [
  'light',
  'neutral',
  'warm',
  'dark',
  'colourful',
] as const
export type PaletteId = (typeof PALETTE_IDS)[number]

export const MATERIAL_IDS = [
  'light-wood',
  'dark-wood',
  'wood',
  'fabric',
  'leather',
  'metal',
  'rattan',
  'brick',
  'stone',
  'plaster',
] as const
export type MaterialId = (typeof MATERIAL_IDS)[number]
