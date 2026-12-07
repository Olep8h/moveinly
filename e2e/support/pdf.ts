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
