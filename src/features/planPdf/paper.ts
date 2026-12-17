// Which paper a drawing goes on and at what scale. The lists are the whole choice: another order
// of papers or another scale is a change of one line here.
import type { Box } from './sheet'

export const PAPERS = {
  A4: { short: 210, long: 297 },
  A3: { short: 297, long: 420 },
} as const

export type PaperName = keyof typeof PAPERS

/** Empty edge of every sheet, mm: home printers cannot print closer than about 5. */
export const MARGIN = 12
/** Room for the title over a drawing and for the line under it, mm. */
export const HEADER = 17
export const FOOTER = 11

/** The overview: the first of these the whole flat fits on, each tried standing and lying. */
export const OVERVIEW_CHOICES: ReadonlyArray<{
  paper: PaperName
  scale: number
}> = [
  { paper: 'A4', scale: 50 },
  { paper: 'A4', scale: 75 },
  { paper: 'A3', scale: 50 },
  { paper: 'A4', scale: 100 },
  { paper: 'A3', scale: 100 },
  { paper: 'A3', scale: 200 },
  { paper: 'A3', scale: 500 },
  { paper: 'A3', scale: 1000 },
]

/** A room's own sheet is always A4, as large as it fits. */
export const ROOM_SCALES = [
  20, 25, 30, 40, 50, 75, 100, 200, 500, 1000,
] as const

export interface SheetLayout {
  width: number
  height: number
  scale: number
  /** Where the drawing goes, its sizes included. */
  drawing: Box
  /** Where the lists beside or under it go. */
  columns: Box[]
}

interface RealSize {
  /** mm of the flat, not of the paper. */
  width: number
  height: number
}

function fits(size: RealSize, scale: number, box: Box, around: number) {
  return (
    size.width / scale + 2 * around <= box.width &&
    size.height / scale + 2 * around <= box.height
  )
}

/** The whole sheet inside its margins, under the title and over the line at the bottom. */
export function contentBox(width: number, height: number): Box {
  return {
    x: MARGIN,
    y: MARGIN + HEADER,
    width: width - 2 * MARGIN,
    height: height - 2 * MARGIN - HEADER - FOOTER,
  }
}

/** Paper, way up and scale of the overview. `around` is what its sizes need on each side, mm. */
export function overviewLayout(size: RealSize, around: number): SheetLayout {
  const layouts = OVERVIEW_CHOICES.flatMap(({ paper, scale }) => {
    const { short, long } = PAPERS[paper]
    const ways = [
      { width: long, height: short },
      { width: short, height: long },
    ]
    return ways.map((way) => ({
      ...way,
      scale,
      drawing: contentBox(way.width, way.height),
      columns: [],
    }))
  })
  return (
    layouts.find((layout) =>
      fits(size, layout.scale, layout.drawing, around),
    ) ?? layouts[layouts.length - 1]
  )
}

const GAP = 6
/** The lists stand in a column beside the drawing, whichever way the sheet is turned. */
const LIST_COLUMN = 82

function roomWays(): Array<Omit<SheetLayout, 'scale'>> {
  const { short, long } = PAPERS.A4
  return [
    { width: long, height: short },
    { width: short, height: long },
  ].map((way) => {
    const box = contentBox(way.width, way.height)
    return {
      ...way,
      drawing: { ...box, width: box.width - LIST_COLUMN - GAP },
      columns: [
        { ...box, x: box.x + box.width - LIST_COLUMN, width: LIST_COLUMN },
      ],
    }
  })
}

/** A room's sheet: the way up that shows it larger (lying when both do alike). */
export function roomLayout(size: RealSize, around: number): SheetLayout {
  const ways = roomWays()
  for (const scale of ROOM_SCALES)
    for (const way of ways)
      if (fits(size, scale, way.drawing, around)) return { ...way, scale }
  return { ...ways[0], scale: ROOM_SCALES[ROOM_SCALES.length - 1] }
}

/** A sheet of lists alone, for what did not fit beside the drawing. */
export function listLayout(): Omit<SheetLayout, 'scale' | 'drawing'> {
  const { short, long } = PAPERS.A4
  const box = contentBox(short, long)
  const half = (box.width - GAP) / 2
  return {
    width: short,
    height: long,
    columns: [0, 1].map((index) => ({
      ...box,
      x: box.x + index * (half + GAP),
      width: half,
    })),
  }
}
