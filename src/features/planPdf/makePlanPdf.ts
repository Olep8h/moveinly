// The plan as a PDF file. Loaded only when someone asks for the file (`planPdf.ts`): the library,
// the two fonts and the sheets are its own chunk.
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import boldUrl from './fonts/Inter-SemiBold.ttf?url'
import regularUrl from './fonts/Inter-Regular.ttf?url'
import { planSheets } from './planSheets'
import { printable } from './printable'
import { pdfMeasure, renderPdf } from './renderPdf'
import type { PlanDocument } from '#/domain'
import type { PdfFonts } from './renderPdf'

async function bytesOf(url: string): Promise<Uint8Array> {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(`The font answered ${answer.status}`)
  return new Uint8Array(await answer.arrayBuffer())
}

let fonts: Promise<PdfFonts> | null = null

/** Both fonts, fetched once; a failed try is not kept, so the next one asks again. */
export function pdfFonts(): Promise<PdfFonts> {
  fonts ??= Promise.all([bytesOf(regularUrl), bytesOf(boldUrl)])
    .then(([regular, bold]) => ({ regular, bold }))
    .catch((error: unknown) => {
      fonts = null
      throw error
    })
  return fonts
}

export async function makePlanPdf(
  name: string,
  plan: PlanDocument,
): Promise<Blob> {
  const loaded = await pdfFonts()
  const locale = getLocale()
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(
    new Date(),
  )
  const sheets = planSheets({ name, plan, date }, pdfMeasure(loaded))
  return renderPdf(sheets, loaded, {
    title: `${printable(name)} · ${m.plan_pdf_overview()}`,
    language: locale,
  })
}
