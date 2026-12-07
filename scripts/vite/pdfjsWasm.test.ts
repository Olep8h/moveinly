import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  PDFJS_WASM_FILES,
  pdfjsVersion,
  pdfjsWasmBase,
  pdfjsWasmPath,
} from './pdfjsWasm'

describe('the pdf.js WebAssembly files', () => {
  it('are all in the installed pdf.js (a new version that renames one fails here)', () => {
    for (const file of PDFJS_WASM_FILES)
      expect(existsSync(pdfjsWasmPath(file)), file).toBe(true)
  })

  it('are served under a folder named by the version, inside /assets/', () => {
    expect(pdfjsWasmBase()).toBe(`/assets/pdfjs-${pdfjsVersion()}/`)
    expect(pdfjsVersion()).toMatch(/^\d+\.\d+\.\d+$/)
  })
})
