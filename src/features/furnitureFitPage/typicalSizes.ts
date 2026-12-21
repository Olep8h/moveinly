// "Orientační rozměry" of `/cs/vejde-se-nabytek`, in centimetres as the page says them. General
// numbers only: the standard mattress sizes, 60 cm of a table's edge per person, wardrobe modules
// of 50 cm and the usual ranges of the other pieces. Nothing here is counted from the shops' feeds
// (owner, 2026-12-21: eHUB lets the feeds serve only the catalogue), and no shop or price is named.

export type Range = readonly [from: number, to: number]

export interface TypicalSize {
  piece: string
  width: Range
  /** A bed's length; a corner sofa's shorter side. */
  depth: Range
  /** A bed's standard mattress width (all are 200 cm long). */
  mattress?: number
  /** A word under the width, where the range needs one. */
  widthNote?: string
}

const BED_LENGTH: Range = [205, 220]
const SOFA_DEPTH: Range = [80, 100]

const bed = (mattress: number, width: Range): TypicalSize => ({
  piece: `Postel, matrace ${mattress} × 200`,
  width,
  depth: BED_LENGTH,
  mattress,
})

export const TYPICAL_SIZES: ReadonlyArray<TypicalSize> = [
  { piece: 'Pohovka dvoumístná', width: [140, 180], depth: SOFA_DEPTH },
  { piece: 'Pohovka trojmístná', width: [180, 230], depth: SOFA_DEPTH },
  {
    piece: 'Rohová sedačka',
    width: [220, 300],
    depth: [150, 220],
  },
  bed(90, [95, 110]),
  bed(140, [145, 160]),
  bed(160, [165, 180]),
  bed(180, [185, 200]),
  { piece: 'Jídelní stůl pro 4', width: [120, 140], depth: [80, 90] },
  { piece: 'Jídelní stůl pro 6', width: [160, 180], depth: [90, 100] },
  {
    piece: 'Šatní skříň',
    width: [100, 250],
    depth: [55, 65],
    widthNote: 'po 50\u00a0cm',
  },
  { piece: 'Televizní stolek', width: [120, 200], depth: [35, 45] },
]

/** "140–180 cm". */
export const rangeText = ([from, to]: Range) => `${from}–${to}\u00a0cm`
