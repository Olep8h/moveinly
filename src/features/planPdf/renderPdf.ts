// Sheets to a PDF file. The only module that knows the PDF library (jsPDF: 134 KB compressed,
// against 593 KB of pdf-lib with its font reader; measured in the spec of 2026-12-17).
import { jsPDF } from 'jspdf'
import type { MeasureText, Sheet, SheetShape } from './sheet'

/** The two fonts as bytes: `fonts/Inter-Regular.ttf` and `fonts/Inter-SemiBold.ttf`. */
export interface PdfFonts {
  regular: Uint8Array
  bold: Uint8Array
}

const POINTS_PER_MM = 72 / 25.4
/** From the middle of the capital letters to the line they stand on, as a share of the font's height. */
const MIDDLE_TO_BASELINE = 0.364

/** Bytes in base64, in pieces: a call with a whole font's bytes has too many arguments. */
function base64(bytes: Uint8Array): string {
  let binary = ''
  for (let start = 0; start < bytes.length; start += 8192)
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192))
  return btoa(binary)
}

function newDocument(fonts: PdfFonts, size: { width: number; height: number }) {
  const doc = new jsPDF({
    unit: 'mm',
    format: [size.width, size.height],
    orientation: size.width > size.height ? 'landscape' : 'portrait',
    compress: true,
  })
  const styles = { regular: 'normal', bold: 'bold' } as const
  for (const weight of ['regular', 'bold'] as const) {
    const file = `Inter-${weight}.ttf`
    doc.addFileToVFS(file, base64(fonts[weight]))
    doc.addFont(file, 'Inter', styles[weight])
  }
  return doc
}

type Document = ReturnType<typeof newDocument>

function pickFont(doc: Document, weight: 'regular' | 'bold', size: number) {
  doc.setFont('Inter', weight === 'bold' ? 'bold' : 'normal')
  doc.setFontSize(size * POINTS_PER_MM)
}

function drawPath(
  doc: Document,
  points: ReadonlyArray<{ x: number; y: number }>,
  isClosed: boolean,
  style: 'S' | 'F' | 'DF',
) {
  const [first, ...rest] = points
  if (rest.length === 0) return
  let previous = first
  const steps = rest.map((point) => {
    const step = [point.x - previous.x, point.y - previous.y]
    previous = point
    return step
  })
  doc.lines(steps, first.x, first.y, [1, 1], style, isClosed)
}

function drawShape(doc: Document, shape: SheetShape) {
  switch (shape.kind) {
    case 'polygon': {
      if (shape.fill) doc.setFillColor(shape.fill)
      if (shape.stroke) {
        doc.setDrawColor(shape.stroke)
        doc.setLineWidth(shape.width ?? 0.1)
      }
      const style = shape.fill ? (shape.stroke ? 'DF' : 'F') : 'S'
      return drawPath(doc, shape.points, true, style)
    }
    case 'line':
      doc.setDrawColor(shape.stroke)
      doc.setLineWidth(shape.width)
      return drawPath(doc, shape.points, false, 'S')
    case 'circle':
      doc.setFillColor(shape.fill)
      doc.setDrawColor(shape.stroke)
      doc.setLineWidth(shape.width)
      doc.circle(shape.x, shape.y, shape.radius, 'DF')
      return
    case 'text': {
      pickFont(doc, shape.weight, shape.size)
      doc.setTextColor(shape.color)
      const width = doc.getTextWidth(shape.text)
      const angle = ((shape.angle ?? 0) * Math.PI) / 180
      // The library turns a text about the start of its baseline: worked out here for every text.
      const back =
        shape.align === 'left'
          ? 0
          : shape.align === 'center'
            ? width / 2
            : width
      const down = shape.size * MIDDLE_TO_BASELINE
      const x = shape.x - back * Math.cos(angle) - down * Math.sin(angle)
      const y = shape.y - back * Math.sin(angle) + down * Math.cos(angle)
      // Its angles go the other way round.
      doc.text(shape.text, x, y, { angle: -(shape.angle ?? 0) })
      if (shape.href)
        doc.link(x, shape.y - shape.size / 2, width, shape.size, {
          url: shape.href,
        })
    }
  }
}

/** The widths of texts in the fonts that will draw them, for laying out the sheets. */
export function pdfMeasure(fonts: PdfFonts): MeasureText {
  const doc = newDocument(fonts, { width: 100, height: 100 })
  return (text, size, weight) => {
    pickFont(doc, weight, size)
    return doc.getTextWidth(text)
  }
}

export function renderPdf(
  sheets: ReadonlyArray<Sheet>,
  fonts: PdfFonts,
  about: { title: string; language: 'cs' | 'en' },
): Blob {
  if (sheets.length === 0) throw new Error('No sheets to print')
  const doc = newDocument(fonts, sheets[0])
  doc.setProperties({ title: about.title, creator: 'moveinly' })
  doc.setLanguage(about.language)
  doc.setLineCap('butt')
  doc.setLineJoin('miter')
  sheets.forEach((sheet, index) => {
    if (index > 0)
      doc.addPage(
        [sheet.width, sheet.height],
        sheet.width > sheet.height ? 'landscape' : 'portrait',
      )
    for (const shape of sheet.shapes) drawShape(doc, shape)
  })
  return doc.output('blob')
}
