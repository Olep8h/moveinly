import { readFile } from 'node:fs/promises'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { expect } from '@playwright/test'
import type { Download, Page } from '@playwright/test'

const MM = 72 / 25.4

/** A downloaded PDF as a reader sees it: the paper of each page in mm, and its words. */
export async function readPdf(download: Download) {
  const data = new Uint8Array(await readFile(await download.path()))
  const pdf = await getDocument({ data, verbosity: 0 }).promise
  return Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const page = await pdf.getPage(index + 1)
      const content = await page.getTextContent()
      return {
        width: Math.round(page.view[2] / MM),
        height: Math.round(page.view[3] / MM),
        text: content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' '),
      }
    }),
  )
}

/** "Export" in the desktop bar, then one of its two files. */
export async function chooseExport(page: Page, item: string | RegExp) {
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

/** Every kept shape of text of a page is found, whatever is between them. */
export function expectWords(text: string, words: ReadonlyArray<string>) {
  for (const word of words) expect(text).toContain(word)
}
