// What every sheet has around its drawing: the title, the line at the bottom, the scale bar.
import { formatLength } from '#/domain'
import { PRODUCTION_ORIGIN } from '#/lib/site'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { MARGIN } from './paper'
import { printable } from './printable'
import { FONT, INK } from './sheet'
import type { Sheet, SheetShape } from './sheet'

export interface FrameTexts {
  project: string
  title: string
  /** Under the title: area, ceiling, scale. */
  facts: string
  date: string
  page: number
  pageCount: number
}

/** The bar is this much of the flat, mm, by scale: something between 2 and 5 cm on paper. */
function barLength(scale: number): number {
  const wanted = 50 * scale
  const steps = [500, 1000, 2000, 5000, 10_000, 20_000, 50_000]
  return steps.filter((step) => step <= wanted).at(-1) ?? steps[0]
}

/** A bar of a known length: it shows the scale even on a sheet printed at another size. */
export function scaleBar(
  scale: number,
  right: number,
  y: number,
): SheetShape[] {
  const real = barLength(scale)
  const width = real / scale
  const left = right - width
  const half = width / 2
  const label = (text: string, x: number): SheetShape => ({
    kind: 'text',
    text,
    x,
    y: y - 2.4,
    size: FONT.small,
    weight: 'regular',
    color: INK.muted,
    align: 'center',
  })
  const piece = (x: number, fill: string): SheetShape => ({
    kind: 'polygon',
    points: [
      { x, y },
      { x: x + half, y },
      { x: x + half, y: y + 1.2 },
      { x, y: y + 1.2 },
    ],
    fill,
    stroke: INK.text,
    width: 0.15,
  })
  return [
    piece(left, INK.text),
    piece(left + half, INK.paper),
    label('0', left),
    label(
      formatLength(real, { unit: 'm', locale: getLocale(), withUnit: true }),
      right,
    ),
  ]
}

/** Title, facts and the bottom line of a sheet. `scale` draws the bar; a sheet of lists has none. */
export function drawFrame(
  sheet: Pick<Sheet, 'width' | 'height'>,
  texts: FrameTexts,
  scale?: number,
): SheetShape[] {
  const right = sheet.width - MARGIN
  const bottom = sheet.height - MARGIN
  const line = (
    text: string,
    place: { x: number; y: number; align: 'left' | 'center' | 'right' },
    look: { size: number; weight?: 'bold'; color?: string; href?: string },
  ): SheetShape => ({
    kind: 'text',
    text,
    ...place,
    size: look.size,
    weight: look.weight ?? 'regular',
    color: look.color ?? INK.muted,
    align: place.align,
    ...(look.href === undefined ? {} : { href: look.href }),
  })
  return [
    line(
      printable(texts.title),
      { x: MARGIN, y: MARGIN + 2.5, align: 'left' },
      { size: FONT.title, weight: 'bold', color: INK.text },
    ),
    line(
      texts.facts,
      { x: MARGIN, y: MARGIN + 8.5, align: 'left' },
      { size: FONT.body },
    ),
    ...(scale === undefined ? [] : scaleBar(scale, right - 3, MARGIN + 5)),
    {
      kind: 'line',
      points: [
        { x: MARGIN, y: bottom - 5 },
        { x: right, y: bottom - 5 },
      ],
      stroke: INK.line,
      width: 0.15,
    },
    line(
      [printable(texts.project), texts.date].filter(Boolean).join(' · '),
      { x: MARGIN, y: bottom - 2, align: 'left' },
      { size: FONT.small },
    ),
    line(
      m.plan_pdf_print_note(),
      { x: MARGIN, y: bottom + 1.8, align: 'left' },
      { size: FONT.small },
    ),
    line(
      new URL(PRODUCTION_ORIGIN).host,
      { x: right, y: bottom + 1.8, align: 'right' },
      { size: FONT.small, href: PRODUCTION_ORIGIN },
    ),
    line(
      m.plan_pdf_page({ page: texts.page, count: texts.pageCount }),
      { x: right, y: bottom - 2, align: 'right' },
      { size: FONT.small },
    ),
  ]
}
