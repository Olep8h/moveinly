import { readFileSync, writeFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { beforeAll, describe, expect, it } from 'vitest'
import { overwriteGetLocale } from '#/paraglide/runtime'
import { sampleFlat } from './planPdf.fixture'
import { planSheets } from './planSheets'
import { pdfMeasure, renderPdf } from './renderPdf'

const font = (name: string) =>
  new Uint8Array(readFileSync(new URL(`./fonts/${name}`, import.meta.url)))
const fonts = {
  regular: font('Inter-Regular.ttf'),
  bold: font('Inter-SemiBold.ttf'),
}

const MM = 72 / 25.4

describe('renderPdf', () => {
  let file: Uint8Array

  beforeAll(async () => {
    overwriteGetLocale(() => 'cs')
    const sheets = planSheets(
      { name: 'Byt Žižkov', plan: sampleFlat(), date: '17. 12. 2026' },
      pdfMeasure(fonts),
    )
    const blob = renderPdf(sheets, fonts, {
      title: 'Byt Žižkov',
      language: 'cs',
    })
    file = new Uint8Array(await blob.arrayBuffer())
    // The sample for a person to look at: PLAN_PDF_OUT=<file> vitest run renderPdf
    if (process.env.PLAN_PDF_OUT) writeFileSync(process.env.PLAN_PDF_OUT, file)
  })

  const open = () => getDocument({ data: file.slice(), verbosity: 0 }).promise

  it('makes a page for the flat and one for each room, in true paper sizes', async () => {
    const pdf = await open()
    expect(pdf.numPages).toBe(6)
    const { view } = await pdf.getPage(1)
    const sides = [view[2] / MM, view[3] / MM].map(Math.round)
    expect([...sides].sort((a, b) => a - b)).toEqual([210, 297])
  })

  it('writes Czech letters as text one can search and copy', async () => {
    const pdf = await open()
    const page = await pdf.getPage(2)
    const content = await page.getTextContent()
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join('|')
    expect(text).toContain('Obývací pokoj s kuchyní')
    expect(text).toContain('Jídelní stůl')
    expect(text).toContain('světle šedá')
    expect(text).toContain('Měřítko')
  })

  it('stays small: two fonts and lines', () => {
    expect(file.length).toBeLessThan(200_000)
  })

  it('says its name and language', async () => {
    const pdf = await open()
    const { info } = await pdf.getMetadata()
    expect(info).toMatchObject({ Title: 'Byt Žižkov', Language: 'cs' })
  })
})
