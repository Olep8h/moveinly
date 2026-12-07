// A PDF's pages as pictures, drawn by pdf.js (`pdfjs-dist`, owner's choice 2026-12-07). Loaded
// only when a PDF is chosen: the library and its worker are separate chunks nobody else fetches.
// Browser only.
import { MAX_PREPARED_EDGE, MAX_PREPARED_PIXELS } from './prepare'
import { DeviceLimitError } from './release'
import type { PDFDocumentProxy } from 'pdfjs-dist'

export type OpenedPdf =
  | {
      ok: true
      pages: number
      document: PDFDocumentProxy
      /** Lets go of the document and its worker. */
      close: () => Promise<void>
    }
  | { ok: false; reason: 'password' | 'unreadable' }

async function library() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs
}

export async function openPdf(data: ArrayBuffer): Promise<OpenedPdf> {
  const pdfjs = await library()
  try {
    const task = pdfjs.getDocument({
      data: new Uint8Array(data),
      // The fonts are drawn by pdf.js itself, never added to the page.
      disableFontFace: true,
    })
    const document = await task.promise
    if (document.numPages < 1) {
      await task.destroy()
      return { ok: false, reason: 'unreadable' }
    }
    return {
      ok: true,
      pages: document.numPages,
      document,
      close: () => task.destroy(),
    }
  } catch (error) {
    return {
      ok: false,
      reason:
        error instanceof Error && error.name === 'PasswordException'
          ? 'password'
          : 'unreadable',
    }
  }
}

/**
 * Draws one page (1-based) with its long edge at `longEdge` px, within the prepared picture's
 * limits: large enough for the model (a quarter can fill its 2576 px), small enough for a phone.
 */
export async function drawPage(
  document: PDFDocumentProxy,
  pageNumber: number,
  longEdge: number = MAX_PREPARED_EDGE,
): Promise<HTMLCanvasElement> {
  const page = await document.getPage(pageNumber)
  const base = page.getViewport({ scale: 1 })
  const scale = Math.min(
    longEdge / Math.max(base.width, base.height),
    Math.sqrt(MAX_PREPARED_PIXELS / (base.width * base.height)),
  )
  const viewport = page.getViewport({ scale })
  const canvas = window.document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const context = canvas.getContext('2d')
  if (!context) throw new DeviceLimitError()
  await page.render({ canvas, canvasContext: context, viewport }).promise
  page.cleanup()
  return canvas
}
