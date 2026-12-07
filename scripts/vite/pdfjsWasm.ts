// pdf.js decodes some kinds of pictures inside a PDF with WebAssembly: JPEG 2000 (`openjpeg.wasm`,
// common in PDFs exported from InDesign), JBIG2 (`jbig2.wasm`, common in scans) and ICC colour
// (`qcms_bg.wasm`). It fetches them by name from the folder given as `wasmUrl`. Without them such a
// picture is left out of the page without a word, so a plan can come out blank.
// This plugin serves the files from our own origin: copied into the build under a folder named by
// pdf.js's version (so `/assets/*`'s year-long cache is safe), and served from `node_modules` by the
// dev server. The address reaches the app as `__PDFJS_WASM_BASE__` (`src/features/planFromPicture/pdfPages.ts`).
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

const require = createRequire(import.meta.url)
const packageDir = dirname(require.resolve('pdfjs-dist/package.json'))

/** The files pdf.js may ask for (its no-WebAssembly fallbacks are left out: every browser we serve has it). */
export const PDFJS_WASM_FILES = [
  'openjpeg.wasm',
  'jbig2.wasm',
  'qcms_bg.wasm',
] as const

export const pdfjsVersion = (): string =>
  (
    JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8')) as {
      version: string
    }
  ).version

/** Where the files are served, with a slash at the end, as pdf.js wants it. */
export const pdfjsWasmBase = (): string => `/assets/pdfjs-${pdfjsVersion()}/`

export const pdfjsWasmPath = (file: string): string =>
  join(packageDir, 'wasm', file)

export function pdfjsWasm(): Plugin {
  const base = pdfjsWasmBase()
  return {
    name: 'moveinly:pdfjs-wasm',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0] ?? ''
        const file = path.startsWith(base) ? path.slice(base.length) : null
        if (
          file === null ||
          !(PDFJS_WASM_FILES as readonly string[]).includes(file)
        )
          return next()
        response.setHeader('content-type', 'application/wasm')
        response.end(readFileSync(pdfjsWasmPath(file)))
      })
    },
    generateBundle() {
      // Only into the files the browser gets, not into the Worker.
      if (this.environment.name !== 'client') return
      for (const file of PDFJS_WASM_FILES)
        this.emitFile({
          type: 'asset',
          fileName: `${base.slice(1)}${file}`,
          source: readFileSync(pdfjsWasmPath(file)),
        })
    },
  }
}
