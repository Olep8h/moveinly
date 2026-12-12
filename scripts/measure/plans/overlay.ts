// Draws a prepared picture with the truth and/or a model's draft over it (and a coordinate grid while
// tracing), into a PNG, through Playwright's Chromium.
//   pnpm tsx scripts/measure/plans/overlay.ts <dataset> <id> --out=<png> [--truth] [--run=<answer.json>]
//     [--grid=100] [--crop=x,y,w,h] [--width=1400] [--ends]
// --ends numbers every opening of a layer (D0, W1...) and rings its `from` end, to read door directions.
import { existsSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium } from '@playwright/test'
import { datasetArg, paths } from './dataset'
import { readDraft } from './draft'
import { toPixels } from './scoring'
import type { Frame, Pt } from './scoring'
import { truthSchema } from './truth'

const dataset = datasetArg()
const id = process.argv[3]
const { values } = parseArgs({
  args: process.argv.slice(4),
  options: {
    out: { type: 'string' },
    truth: { type: 'boolean', default: false },
    run: { type: 'string' },
    grid: { type: 'string' },
    crop: { type: 'string' },
    width: { type: 'string', default: '1400' },
    ends: { type: 'boolean', default: false },
  },
})
if (!values.out) throw new Error('--out is needed')
const at = paths(dataset)
const picture = readFileSync(at.picture(id))
const [W, H] = [picture.readUInt32BE(16), picture.readUInt32BE(20)]

type Segment = { type: string; from: Pt; to: Pt }
const layers: {
  polygons: Pt[][]
  colour: string
  names: string[]
  openings: Segment[]
}[] = []
if (values.truth && existsSync(at.truth(id))) {
  const truth = truthSchema.parse(
    JSON.parse(readFileSync(at.truth(id), 'utf8')),
  )
  layers.push({
    polygons: truth.rooms.map((r) => r.contour),
    colour: '0,150,80',
    names: truth.rooms.map((r) => r.name),
    openings: truth.openings,
  })
}
if (values.run) {
  const answer = JSON.parse(readFileSync(values.run, 'utf8')) as {
    frame: Frame
    draft: unknown
  }
  const draft = readDraft(answer.draft)
  if (draft)
    layers.push({
      polygons: draft.rooms.map((r) =>
        r.contour.map((p) => toPixels(p, answer.frame, W, H)),
      ),
      colour: '220,40,40',
      names: draft.rooms.map((r) => r.name),
      openings: draft.openings.map((o) => ({
        type: o.type,
        from: toPixels(o.from, answer.frame, W, H),
        to: toPixels(o.to, answer.frame, W, H),
      })),
    })
}

const [cx, cy, cw, ch] = values.crop
  ? values.crop.split(',').map(Number)
  : [0, 0, W, H]
const scale = Number(values.width) / cw
const step = values.grid ? Number(values.grid) : 0
const lines: string[] = []
for (let x = 0; step && x <= W; x += step)
  lines.push(
    `<line x1="${x}" y1="0" x2="${x}" y2="${H}" class="g${x % (step * 5) === 0 ? ' major' : ''}"/><text x="${x + 2}" y="${cy + 14 / scale}" class="t">${x}</text>`,
  )
for (let y = 0; step && y <= H; y += step)
  lines.push(
    `<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="g${y % (step * 5) === 0 ? ' major' : ''}"/><text x="${cx + 2 / scale}" y="${y - 2}" class="t">${y}</text>`,
  )
const shapes = layers.flatMap((layer) =>
  layer.polygons.map((polygon, i) => {
    const points = polygon.map((p) => `${p.x},${p.y}`).join(' ')
    const mid = polygon.reduce(
      (s, p) => ({
        x: s.x + p.x / polygon.length,
        y: s.y + p.y / polygon.length,
      }),
      { x: 0, y: 0 },
    )
    return (
      `<polygon points="${points}" style="fill:rgba(${layer.colour},.22);stroke:rgb(${layer.colour});stroke-width:${2 / scale}"/>` +
      `<text x="${mid.x}" y="${mid.y}" class="n" style="fill:rgb(${layer.colour})">${layer.names[i].replace(/[<&]/g, '')}</text>`
    )
  }),
)
// Openings: a door a solid bar, a window a dashed one, a passage dotted; each with its first letter.
const DASH = { door: 'none', window: '6 3', passage: '2 3' } as const
const bars = layers.flatMap((layer) =>
  layer.openings.map((o, index) => {
    const dash = o.type in DASH ? DASH[o.type as keyof typeof DASH] : 'none'
    return (
      `<line x1="${o.from.x}" y1="${o.from.y}" x2="${o.to.x}" y2="${o.to.y}" style="stroke:rgb(${layer.colour});stroke-width:${6 / scale};stroke-dasharray:${
        dash === 'none'
          ? 'none'
          : dash
              .split(' ')
              .map((n) => Number(n) / scale)
              .join(' ')
      };opacity:.85"/>` +
      `<text x="${(o.from.x + o.to.x) / 2}" y="${(o.from.y + o.to.y) / 2 - 6 / scale}" class="o" style="fill:rgb(${layer.colour})">${o.type.slice(0, 1).toUpperCase()}${values.ends ? index : ''}</text>` +
      (values.ends
        ? `<circle cx="${o.from.x}" cy="${o.from.y}" r="${5 / scale}" style="fill:none;stroke:rgb(${layer.colour});stroke-width:${2 / scale}"/>`
        : '')
    )
  }),
)
const html = `<!doctype html><html><body style="margin:0">
<div style="position:relative;width:${W}px;height:${H}px;transform:scale(${scale}) translate(${-cx}px,${-cy}px);transform-origin:0 0">
<img src="data:image/png;base64,${picture.toString('base64')}" style="position:absolute;inset:0">
<svg width="${W}" height="${H}" style="position:absolute;inset:0"><style>
.g{stroke:rgba(0,90,255,.35);stroke-width:${1 / scale}}.major{stroke:rgba(0,90,255,.7)}
.t{fill:#0050ff;font:${11 / scale}px sans-serif}.n{font:bold ${13 / scale}px sans-serif;text-anchor:middle}.o{font:bold ${12 / scale}px sans-serif;text-anchor:middle}
</style>${lines.join('')}${shapes.join('')}${bars.join('')}</svg></div></body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: Math.round(cw * scale), height: Math.round(ch * scale) },
})
await page.setContent(html)
await page.screenshot({ path: values.out })
await browser.close()
console.log(
  `${values.out}: ${Math.round(cw * scale)}x${Math.round(ch * scale)}`,
)
