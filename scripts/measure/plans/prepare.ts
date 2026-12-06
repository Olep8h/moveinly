// S0: the pictures the model sees. A PDF page is drawn at 2576 px on its long edge, rotation applied
// (and copied alone into a one-page PDF for the PDF input form); a picture is kept at its own size,
// only made smaller when it is over 2576 px. macOS only (PDFKit, sips).
//   pnpm tsx scripts/measure/plans/prepare.ts <dataset folder>
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_EDGE, datasetArg, isPdf, paths, readManifest } from './dataset'

const here = dirname(fileURLToPath(import.meta.url))
const dataset = datasetArg()
const at = paths(dataset)
mkdirSync(join(dataset, 'prepared'), { recursive: true })

for (const entry of readManifest(dataset)) {
  const source = join(dataset, entry.file)
  if (isPdf(entry)) {
    const page = String(entry.page ?? 1)
    const swift = join(here, 'render-pdf.swift')
    const size = execFileSync(
      'swift',
      [swift, 'png', source, page, String(MAX_EDGE), at.picture(entry.id)],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    ).trim()
    execFileSync('swift', [swift, 'page', source, page, at.page(entry.id)], {
      stdio: 'ignore',
    })
    console.log(`${entry.id}: pdf page ${page} -> ${size}`)
  } else {
    // sips -Z also enlarges: only a picture over the limit is made smaller.
    const shrink =
      Math.max(...sizeOf(source)) > MAX_EDGE ? ['-Z', String(MAX_EDGE)] : []
    execFileSync(
      'sips',
      ['-s', 'format', 'png', ...shrink, source, '--out', at.picture(entry.id)],
      { stdio: 'ignore' },
    )
    console.log(
      `${entry.id}: picture -> ${sizeOf(at.picture(entry.id)).join('x')}`,
    )
  }
}

function sizeOf(file: string): number[] {
  const info = execFileSync(
    'sips',
    ['-g', 'pixelWidth', '-g', 'pixelHeight', file],
    { encoding: 'utf8' },
  )
  return [...info.matchAll(/pixel(?:Width|Height): (\d+)/g)].map((m) =>
    Number(m[1]),
  )
}
