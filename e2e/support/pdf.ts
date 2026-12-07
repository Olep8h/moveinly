import { readFileSync } from 'node:fs'

/**
 * A tiny PDF of `pages` pages, each a dark rectangle outline on white (a plan-like drawing),
 * written by hand with a correct cross-reference table, so pdf.js opens it without complaint.
 */
export function makePlanPdf(pages: number): Buffer {
  const objects: string[] = []
  const pageIds = Array.from({ length: pages }, (_, i) => 3 + i * 2)
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages} >>`
  pageIds.forEach((id, i) => {
    const inset = 40 + i * 30
    const stream = `4 w 0 0 0 RG ${inset} ${inset} ${400 - 2 * inset} ${300 - 2 * inset} re S 200 ${inset} m 200 ${300 - inset} l S`
    objects[id] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 300] /Contents ${id + 1} 0 R /Resources << >> >>`
    objects[id + 1] =
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  })
  let body = '%PDF-1.4\n'
  const offsets: number[] = []
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = body.length
    body += `${id} 0 obj\n${objects[id]}\nendobj\n`
  }
  const xref = body.length
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`
  for (let id = 1; id < objects.length; id++)
    body += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  body += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(body, 'latin1')
}

/**
 * A small JPEG 2000 picture of a plan (a dark rectangle split in two, 240 x 180, made with macOS
 * `sips` from a bitmap): the kind of picture InDesign puts into a PDF (`/JPXDecode`).
 */
export const planJp2 = (): Buffer =>
  readFileSync(new URL('./plan.jp2', import.meta.url))

/**
 * A one-page PDF whose whole page is one JPEG 2000 picture (`/Filter /JPXDecode`), as a brochure
 * exported from InDesign is; `picture` is the picture's bytes (pass broken ones to see a page that
 * cannot be drawn).
 */
export function makeJpxPdf(
  picture: Buffer,
  size: { width: number; height: number } = { width: 240, height: 180 },
): Buffer {
  const content = `q 400 0 0 300 0 0 cm /Im1 Do Q`
  const parts: Array<string | Buffer> = []
  const offsets: number[] = []
  let length = 0
  const add = (part: string | Buffer) => {
    parts.push(part)
    length +=
      typeof part === 'string' ? Buffer.byteLength(part, 'latin1') : part.length
  }
  const object = (id: number, ...body: Array<string | Buffer>) => {
    offsets[id] = length
    add(`${id} 0 obj\n`)
    body.forEach(add)
    add('\nendobj\n')
  }
  add('%PDF-1.5\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(
    3,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 300] /Contents 4 0 R /Resources << /XObject << /Im1 5 0 R >> >> >>',
  )
  object(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  object(
    5,
    `<< /Type /XObject /Subtype /Image /Width ${size.width} /Height ${size.height} /Filter /JPXDecode /Length ${picture.length} >>\nstream\n`,
    picture,
    '\nendstream',
  )
  const xref = length
  add(`xref\n0 6\n0000000000 65535 f \n`)
  for (let id = 1; id <= 5; id++)
    add(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return Buffer.concat(
    parts.map((part) =>
      typeof part === 'string' ? Buffer.from(part, 'latin1') : part,
    ),
  )
}
