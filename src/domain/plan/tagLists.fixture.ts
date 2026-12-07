// The B6 tag lists (`PALETTE_IDS`, `MATERIAL_IDS` in `src/domain/taste/styles.ts`) as each plan
// schema version accepts them: a product's `palette` and `materials` are part of the plan since
// version 7. A version's entry is frozen: a change to a list is a new schema version with a
// migration, and a new entry here (`tagLists.test.ts` checks it).

export interface TagLists {
  readonly palette: readonly string[]
  readonly materials: readonly string[]
}

export const TAG_LISTS_BY_SCHEMA_VERSION: Readonly<
  Partial<Record<number, TagLists>>
> = {
  7: {
    palette: ['light', 'neutral', 'warm', 'dark', 'colourful'],
    materials: [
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
    ],
  },
  8: {
    palette: ['light', 'neutral', 'warm', 'dark', 'colourful'],
    materials: [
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
    ],
  },
}
