// The lists of a room's sheet: rows that flow down a column and on to the next one.
import { drawMark, MARK_RADIUS } from './marks'
import { FONT, INK } from './sheet'
import type { Box, FontWeight, MeasureText, SheetShape } from './sheet'

const LINE = 4
const ROW_GAP = 1.6
const HEADING = 7
const INDENT = 2 * MARK_RADIUS + 2
const MAX_LINES = 2

export interface ListRow {
  mark: string
  look: 'item' | 'opening'
  title: string
  /** Lines under the title: the size, the product. */
  details: string[]
}

export interface List {
  heading: string
  rows: ListRow[]
}

/** Breaks a text at its spaces into at most two lines; what is left ends with "…". */
export function wrapText(
  text: string,
  width: number,
  size: number,
  weight: FontWeight,
  measure: MeasureText,
  maxLines = MAX_LINES,
): string[] {
  const fits = (line: string) => measure(line, size, weight) <= width
  const cut = (line: string) => {
    if (fits(line)) return line
    let short = line
    while (short.length > 1 && !fits(`${short}…`)) short = short.slice(0, -1)
    return `${short.trimEnd()}…`
  }
  const lines: string[] = []
  let rest = text
  while (rest !== '' && lines.length < maxLines - 1 && !fits(rest)) {
    const words = rest.split(' ')
    let count = words.length - 1
    while (count > 0 && !fits(words.slice(0, count).join(' '))) count--
    // One word too long for a line is cut, not broken.
    if (count === 0) break
    lines.push(words.slice(0, count).join(' '))
    rest = words.slice(count).join(' ')
  }
  if (rest !== '') lines.push(cut(rest))
  return lines
}

interface Block {
  height: number
  draw: (x: number, y: number) => SheetShape[]
  /** A heading is never left alone at the foot of a column. */
  isHeading?: boolean
}

function headingBlock(text: string): Block {
  return {
    height: HEADING,
    isHeading: true,
    draw: (x, y) => [
      {
        kind: 'text',
        text,
        x,
        y: y + FONT.heading / 2 + 0.5,
        size: FONT.heading,
        weight: 'bold',
        color: INK.text,
        align: 'left',
      },
    ],
  }
}

function rowBlock(row: ListRow, width: number, measure: MeasureText): Block {
  const room = width - INDENT
  const lines = [
    ...wrapText(row.title, room, FONT.body, 'bold', measure).map((text) => ({
      text,
      weight: 'bold' as const,
      color: INK.text,
    })),
    ...row.details.flatMap((detail) =>
      wrapText(detail, room, FONT.body, 'regular', measure).map((text) => ({
        text,
        weight: 'regular' as const,
        color: INK.muted,
      })),
    ),
  ]
  return {
    height: lines.length * LINE + ROW_GAP,
    draw: (x, y) => [
      ...drawMark(row.mark, { x: x + MARK_RADIUS, y: y + LINE / 2 }, row.look),
      ...lines.map((line, index): SheetShape => ({
        kind: 'text',
        text: line.text,
        x: x + INDENT,
        y: y + (index + 0.5) * LINE,
        size: FONT.body,
        weight: line.weight,
        color: line.color,
        align: 'left',
      })),
    ],
  }
}

/**
 * Sets the lists into columns, one after another. `nextColumns` gives the columns of one more
 * sheet when they run out. The answer is the shapes of each sheet, the first one first.
 */
export function flowLists(
  lists: ReadonlyArray<List>,
  firstColumns: ReadonlyArray<Box>,
  nextColumns: ReadonlyArray<Box>,
  measure: MeasureText,
): SheetShape[][] {
  const width = Math.min(
    ...[...firstColumns, ...nextColumns].map((column) => column.width),
  )
  const blocks = lists
    .filter((list) => list.rows.length > 0)
    .flatMap((list) => [
      headingBlock(list.heading),
      ...list.rows.map((row) => rowBlock(row, width, measure)),
    ])
  const sheets: SheetShape[][] = [[]]
  let columns = firstColumns
  let column = 0
  let y = columns[0].y
  blocks.forEach((block, index) => {
    const needed =
      block.height + (block.isHeading ? (blocks[index + 1]?.height ?? 0) : 0)
    const isColumnEmpty = y === columns[column].y
    if (
      y + needed > columns[column].y + columns[column].height &&
      !isColumnEmpty
    ) {
      column += 1
      if (column === columns.length) {
        sheets.push([])
        columns = nextColumns
        column = 0
      }
      y = columns[column].y
    }
    // A little air over a heading that is not at the top.
    if (block.isHeading && y !== columns[column].y) y += 2
    sheets[sheets.length - 1].push(...block.draw(columns[column].x, y))
    y += block.height
  })
  return sheets
}
