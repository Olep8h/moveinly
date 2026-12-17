// The tags a taste profile is made of. Quiz photos and catalogue products carry them.

/**
 * The styles a product's picture is scored for, in the order of its numbers (`STYLE_MODEL`):
 * a change here means scoring every picture again.
 */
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

/**
 * The styles of a person's taste (the quiz's second version, owner 2026-12-16): the same ones and
 * `modern`, which the model has no numbers for; the catalogue's sort counts it half as `minimal`
 * and half as `scandinavian` (`profileStyleUnit`).
 */
export const TASTE_STYLE_IDS = [
  'scandinavian',
  'modern',
  'japandi',
  'minimal',
  'mid-century',
  'industrial',
  'boho',
  'classic',
  'rustic',
] as const
export type TasteStyleId = (typeof TASTE_STYLE_IDS)[number]

// PALETTE_IDS and MATERIAL_IDS are part of the plan schema (a product's `palette` and `materials`,
// schema version 7). Change either only together with a plan migration: change the plan schema
// version and add a migration (src/domain/plan/migrations.ts), then add the new lists for the new
// version to src/domain/plan/tagLists.fixture.ts. `tagLists.test.ts` fails otherwise.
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
