import { useEffect, useState } from 'react'
import { drawPage } from './pdfPages'
import { releaseCanvas } from './release'
import type { PDFDocumentProxy } from 'pdfjs-dist'

/** Pages drawn as thumbnails, at most this many (a brochure's plan is rarely further in). */
export const MAX_THUMBNAILS = 40
const THUMBNAIL_EDGE = 280

/** Small pictures of a PDF's pages, drawn one after another; null until a page is drawn. Browser only. */
export function usePdfThumbnails(
  document: PDFDocumentProxy | null,
  pageCount: number,
): Array<string | null> {
  const [thumbnails, setThumbnails] = useState<Array<string | null>>(() =>
    Array.from({ length: Math.min(pageCount, MAX_THUMBNAILS) }, () => null),
  )
  useEffect(() => {
    if (!document) return
    const run = { isCurrent: true }
    void (async () => {
      for (let page = 1; page <= Math.min(pageCount, MAX_THUMBNAILS); page++) {
        try {
          const { canvas } = await drawPage(document, page, THUMBNAIL_EDGE)
          const url = canvas.toDataURL('image/png')
          releaseCanvas(canvas)
          if (!run.isCurrent) return
          setThumbnails((current) =>
            current.map((entry, i) => (i === page - 1 ? url : entry)),
          )
        } catch {
          // A page that cannot be drawn keeps its number only.
        }
      }
    })()
    return () => {
      run.isCurrent = false
    }
  }, [document, pageCount])
  return thumbnails
}
