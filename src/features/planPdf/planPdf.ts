import { track } from '#/features/events/track'
import { downloadBlob } from '#/features/projects/download'
import { fileSlug } from '#/features/projects/projectFile'
import { m } from '#/paraglide/messages'
import type { PlanDocument } from '#/domain'

/** The chunk that makes the file. The server never makes one, so its bundle goes without. */
const loadMaker = () =>
  import.meta.env.SSR
    ? Promise.reject(new Error('A PDF is made in the browser'))
    : import('./makePlanPdf')

/** Fetches what the file needs before it is asked for: the menu it is in has been opened. */
export function warmUpPlanPdf(): void {
  void loadMaker()
    .then((maker) => maker.pdfFonts())
    // Asked for again, and told about, when the file itself is wanted.
    .catch(() => {})
}

/** Makes the plan's PDF and hands it to the browser as a download. Browser only. */
export async function downloadPlanPdf(
  name: string,
  plan: PlanDocument,
): Promise<void> {
  const { makePlanPdf } = await loadMaker()
  downloadBlob(
    [fileSlug(name), `${m.plan_pdf_file()}.pdf`].filter(Boolean).join('-'),
    await makePlanPdf(name, plan),
  )
  track('plan_pdf_made')
}
