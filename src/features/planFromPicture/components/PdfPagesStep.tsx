import { LoaderCircle } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { MAX_THUMBNAILS, usePdfThumbnails } from '../usePdfThumbnails'
import { StepHeading } from './StepHeading'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PdfSource } from '../flow'

/**
 * Which page of a PDF is the plan: the pages as thumbnails in a radio group (arrow keys move
 * between them), then "Continue" draws the chosen one large enough for reading.
 */
export function PdfPagesStep(props: {
  focus: boolean
  pdf: PdfSource
  page: number
  document: PDFDocumentProxy | null
  isDrawing: boolean
  onPick: (page: number) => void
  onContinue: () => void
  onOtherFile: () => void
}) {
  const thumbnails = usePdfThumbnails(props.document, props.pdf.pageCount)
  const pages = Array.from(
    { length: Math.min(props.pdf.pageCount, MAX_THUMBNAILS) },
    (_, i) => i + 1,
  )
  return (
    <div className="motion-safe:animate-screen-in flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <StepHeading focus={props.focus}>{m.picture_pages_title()}</StepHeading>
        <p className="text-muted-foreground text-pretty">
          {m.picture_pages_hint()}
        </p>
      </div>
      <fieldset>
        <legend className="sr-only">{m.picture_pages_title()}</legend>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {pages.map((page) => {
            const isChosen = page === props.page
            const url = thumbnails[page - 1]
            return (
              <li key={page}>
                <label
                  className={cn(
                    'bg-card has-focus-visible:ring-ring flex cursor-pointer flex-col gap-2 rounded-xl border p-2 has-focus-visible:ring-2',
                    isChosen && 'border-primary ring-primary/30 ring-2',
                  )}
                >
                  <input
                    type="radio"
                    name="pdf-page"
                    className="sr-only"
                    checked={isChosen}
                    onChange={() => props.onPick(page)}
                  />
                  <span className="bg-background flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md">
                    {url ? (
                      <img
                        src={url}
                        alt=""
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <LoaderCircle
                        aria-hidden="true"
                        className="text-muted-foreground size-4 animate-spin motion-reduce:animate-none"
                      />
                    )}
                  </span>
                  <span className="text-center text-sm">
                    {m.picture_page({ page })}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>
      {props.pdf.pageCount > MAX_THUMBNAILS && (
        <p className="text-muted-foreground text-sm">
          {m.picture_pages_more({ count: MAX_THUMBNAILS })}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className="text-muted-foreground text-sm">
          {m.picture_pdf_file({
            name: props.pdf.name,
            page: props.page,
            count: props.pdf.pageCount,
          })}
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={props.onOtherFile}>
            {m.picture_other_file()}
          </Button>
          <Button disabled={props.isDrawing} onClick={props.onContinue}>
            {props.isDrawing && (
              <LoaderCircle className="animate-spin motion-reduce:animate-none" />
            )}
            {m.picture_continue()}
          </Button>
        </div>
      </div>
    </div>
  )
}
