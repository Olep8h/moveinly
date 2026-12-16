import { Button } from '#/components/ui/button'
import { EditorNotice } from '#/features/projects/components/EditorNotice'
import { m } from '#/paraglide/messages'
import type { PlanPdf } from '../usePlanPdf'

/** Says that the PDF is being made or is ready (the browser shows the file itself), and shows a failure with "Try again". */
export function PlanPdfNotice({ pdf }: { pdf: PlanPdf }) {
  return (
    <>
      <span role="status" className="sr-only" data-testid="plan-pdf-status">
        {pdf.status === 'working' && m.plan_pdf_working()}
        {pdf.status === 'done' && m.plan_pdf_done()}
      </span>
      {pdf.status === 'failed' && (
        <EditorNotice role="alert">
          {m.plan_pdf_failed()}
          <Button variant="outline" size="xs" onClick={pdf.make}>
            {m.states_try_again()}
          </Button>
          <Button variant="outline" size="xs" onClick={pdf.dismiss}>
            {m.projects_dismiss()}
          </Button>
        </EditorNotice>
      )}
    </>
  )
}
