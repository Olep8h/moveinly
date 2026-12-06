// S0: scores every answer of a stage against the truth and prints a table per variant.
//   pnpm tsx scripts/measure/plans/score.ts <dataset> --stage=1
// Writes <dataset>/scores/<stage>.json (per answer). Only aggregated, anonymous numbers go into the report.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { datasetArg, paths } from './dataset'
import { draftSchema } from './draft'
import { areaOf, coverIoU, matchRooms, toPixels } from './scoring'
import type { Frame } from './scoring'
import { truthSchema } from './truth'

const CELL = 4
const dataset = datasetArg()
const { values } = parseArgs({
  args: process.argv.slice(3),
  options: { stage: { type: 'string' } },
})
if (!values.stage) throw new Error('--stage is needed')
const at = paths(dataset)
const folder = join(dataset, 'runs', values.stage)

interface Row {
  plan: string
  variant: string
  ok: boolean
  kindOk: boolean
  invented: boolean | null
  sketchFlagged: boolean | null
  levelsFlagged: boolean | null
  cover: number | null
  roomIoU: number | null
  found: number | null
  extra: number | null
  areaErr: number | null
  scaleErr: number | null
  openingsErr: number | null
  usd: number
  seconds: number
}

const rows: Row[] = []
for (const file of readdirSync(folder).filter((f) => f.endsWith('.json'))) {
  const [plan, ...rest] = file.replace(/\.json$/, '').split('.')
  const variant = rest.join('.').replace(/\.r\d+$/, '')
  const answer = JSON.parse(readFileSync(join(folder, file), 'utf8')) as {
    frame: Frame
    draft: unknown
    usd: number
    seconds: number
  }
  const truth = truthSchema.parse(
    JSON.parse(readFileSync(at.truth(plan), 'utf8')),
  )
  const picture = readFileSync(at.picture(plan))
  const [W, H] = [picture.readUInt32BE(16), picture.readUInt32BE(20)]
  const draft = draftSchema.nullable().catch(null).parse(answer.draft)
  const base = {
    plan: plan,
    variant,
    usd: answer.usd,
    seconds: answer.seconds,
  }
  if (!draft) {
    rows.push({
      ...base,
      ok: false,
      kindOk: false,
      invented: null,
      sketchFlagged: null,
      levelsFlagged: null,
      cover: truth.rooms.length ? 0 : null,
      roomIoU: null,
      found: null,
      extra: null,
      areaErr: null,
      scaleErr: null,
      openingsErr: null,
    })
    continue
  }
  const drawn = draft.rooms.map((r) =>
    r.contour.map((p) => toPixels(p, answer.frame, W, H)),
  )
  const truthRooms = truth.rooms.map((r) => r.contour)
  // A draft's scale in mm per picture pixel; a PDF answer gives it per thousandth of the page width.
  const scale =
    draft.scale.mmPerPixel === null
      ? null
      : answer.frame.kind === 'pdf'
        ? (draft.scale.mmPerPixel * 1000) / W
        : draft.scale.mmPerPixel
  const matches = truthRooms.length
    ? matchRooms(truthRooms, drawn, W, H, CELL)
    : []
  const areaErrors = matches.flatMap((m) => {
    const labelled = truth.rooms[m.truth].labelledArea
    if (labelled === null || m.drawn === null || scale === null) return []
    return [
      Math.abs((areaOf(drawn[m.drawn]) * scale * scale) / 1e6 - labelled) /
        labelled,
    ]
  })
  const count = (type: string) =>
    draft.openings.filter((o) => o.type === type).length
  const warns = draft.warnings.join(' ').toLowerCase()
  rows.push({
    ...base,
    ok: true,
    kindOk: draft.kind === truth.kind,
    invented: truth.kind === 'not-a-plan' ? draft.rooms.length > 0 : null,
    sketchFlagged:
      truth.kind === 'sketch'
        ? draft.kind === 'sketch' && /sketch|approx/.test(warns)
        : null,
    levelsFlagged:
      truth.levelsOnSheet > 1
        ? draft.levelsOnSheet > 1 && /level|storey|floor|\+1/.test(warns)
        : null,
    cover:
      truth.kind === 'not-a-plan'
        ? null
        : coverIoU(truthRooms, drawn, W, H, CELL),
    roomIoU: matches.length
      ? matches.reduce((s, m) => s + m.iou, 0) / matches.length
      : null,
    found: matches.length
      ? matches.filter((m) => m.iou >= 0.5).length / matches.length
      : null,
    extra:
      truth.kind === 'floor-plan'
        ? drawn.length - matches.filter((m) => m.drawn !== null).length
        : null,
    areaErr: areaErrors.length ? median(areaErrors) : null,
    scaleErr:
      truth.mmPerPixel !== null && scale !== null
        ? Math.abs(scale - truth.mmPerPixel) / truth.mmPerPixel
        : truth.mmPerPixel !== null
          ? 1
          : null,
    openingsErr:
      truth.kind === 'floor-plan'
        ? Math.abs(count('door') - truth.doors) +
          Math.abs(count('window') - truth.windows)
        : null,
  })
}

mkdirSync(join(dataset, 'scores'), { recursive: true })
writeFileSync(
  join(dataset, 'scores', `${values.stage}.json`),
  JSON.stringify(rows, null, 1),
)

const variants = [...new Set(rows.map((r) => r.variant))].sort()
const pct = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)}%`)
const mean = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null)
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null
}
const share = (xs: (boolean | null)[]) => {
  const v = xs.filter((x): x is boolean => x !== null)
  return v.length ? `${v.filter(Boolean).length}/${v.length}` : '–'
}
console.log(
  '| variant | answers | cover IoU | room IoU | rooms found | extra rooms | area error (median) | scale error (median) | openings off | not-a-plan invented | sketch flagged | levels flagged | USD | s/answer |',
)
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for (const variant of variants) {
  const r = rows.filter((x) => x.variant === variant)
  const floor = r.filter(
    (x) => x.cover !== null && x.invented === null && x.sketchFlagged === null,
  )
  console.log(
    `| ${variant} | ${r.filter((x) => x.ok).length}/${r.length} | ${pct(mean(floor.map((x) => x.cover)))} | ${pct(mean(floor.map((x) => x.roomIoU)))} | ${pct(mean(floor.map((x) => x.found)))} | ${(mean(floor.map((x) => x.extra)) ?? 0).toFixed(1)} | ${pct(medianOrNull(r.map((x) => x.areaErr)))} | ${pct(medianOrNull(r.map((x) => x.scaleErr)))} | ${(mean(floor.map((x) => x.openingsErr)) ?? 0).toFixed(1)} | ${share(r.map((x) => x.invented))} | ${share(r.map((x) => x.sketchFlagged))} | ${share(r.map((x) => x.levelsFlagged))} | ${r.reduce((s, x) => s + x.usd, 0).toFixed(2)} | ${Math.round(mean(r.map((x) => x.seconds)) ?? 0)} |`,
  )
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
function medianOrNull(xs: (number | null)[]): number | null {
  const v = xs.filter((x): x is number => x !== null)
  return v.length ? median(v) : null
}
