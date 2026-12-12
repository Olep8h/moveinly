// S0: scores every answer of a stage against the truth and prints a table per variant.
//   pnpm tsx scripts/measure/plans/score.ts <dataset> --stage=3 [--also=2]
// --also takes the answers of another stage too, for the variants this stage has (as earlier rounds).
// Writes <dataset>/scores/<stage>.json (per answer). Only aggregated, anonymous numbers go into the report.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { datasetArg, paths } from './dataset'
import { convert } from './convert'
import { readDraft } from './draft'
import type { Draft } from './draft'
import {
  areaOf,
  coverIoU,
  doorDirections,
  matchOpenings,
  matchRooms,
  toPixels,
} from './scoring'
import type { Frame } from './scoring'
import { truthSchema } from './truth'
import type { Truth } from './truth'

const CELL = 4
/** An opening counts as found when its middle is this share of the picture's long edge from the truth's. */
const OPENING_REACH = 0.02

const dataset = datasetArg()
const { values } = parseArgs({
  args: process.argv.slice(3),
  options: { stage: { type: 'string' }, also: { type: 'string' } },
})
if (!values.stage) throw new Error('--stage is needed')
const at = paths(dataset)

interface Row {
  plan: string
  variant: string
  /** Which repeat: the stage and the round within it. */
  round: string
  ok: boolean
  kindOk: boolean
  /** Not a plan: the draft has rooms. */
  invented: boolean | null
  /** The warnings the sheet calls for, each said and backed by the drawing. */
  warned: boolean | null
  /** The product's conversion makes a plan of it (plan sheets only). */
  validPlan: boolean | null
  /** Cover of the plan the product makes of the answer (`fromDraft`). */
  coverAfter: number | null
  cover: number | null
  roomIoU: number | null
  found: number | null
  extra: number | null
  areaErr: number | null
  scaleErr: number | null
  /** Truth openings found at their place with their type, at their place only, and drawn ones that are right. */
  openingsFound: number | null
  openingsPlaced: number | null
  openingsPrecision: number | null
  /** The found doors of the converted plan that open the right way (`doorDirections`). */
  doors: ReturnType<typeof doorDirections> | null
  usd: number
  seconds: number
}

const WARNING_WORDS = {
  'height-step': /height|step|podium|raised|level|\+1/,
  sketch: /sketch|approx/,
  'other-levels': /level|storey|floor/,
} as const

function scoreOne(
  truth: Truth,
  draft: Draft | null,
  frame: Frame,
  W: number,
  H: number,
) {
  const plan = truth.kind !== 'not-a-plan'
  if (!draft)
    return {
      ok: false,
      kindOk: false,
      invented: null,
      warned: truth.expectedWarnings.length ? false : null,
      validPlan: plan ? false : null,
      coverAfter: plan ? 0 : null,
      cover: plan ? 0 : null,
      roomIoU: plan ? 0 : null,
      found: plan ? 0 : null,
      extra: null,
      areaErr: null,
      scaleErr: null,
      openingsFound: truth.openings.length ? 0 : null,
      openingsPlaced: truth.openings.length ? 0 : null,
      openingsPrecision: null,
      doors: null,
    }
  const drawn = draft.rooms.map((r) =>
    r.contour.map((p) => toPixels(p, frame, W, H)),
  )
  const truthRooms = truth.rooms.map((r) => r.contour)
  // A draft's scale in mm per picture pixel; a PDF answer gives it per thousandth of the page width.
  const scale =
    draft.scale.mmPerPixel === null
      ? null
      : frame.kind === 'pdf'
        ? (draft.scale.mmPerPixel * 1000) / W
        : draft.scale.mmPerPixel
  const matches = truthRooms.length
    ? matchRooms(truthRooms, drawn, W, H, CELL)
    : []
  const areaErrors = matches.flatMap((m) => {
    const labelled = truth.rooms[m.truth]?.labelledArea ?? null
    const room = m.drawn === null ? undefined : drawn[m.drawn]
    if (labelled === null || !room || scale === null) return []
    return [
      Math.abs((areaOf(room) * scale * scale) / 1e6 - labelled) / labelled,
    ]
  })
  const openings = matchOpenings(
    truth.openings,
    draft.openings.map((o) => ({
      type: o.type,
      from: toPixels(o.from, frame, W, H),
      to: toPixels(o.to, frame, W, H),
    })),
    OPENING_REACH * Math.max(W, H),
  )
  const product = plan ? convert(draft, frame, W, H) : null
  // Said by its code, or (answers of S0, before the codes) in the words of the model's text.
  const codes = new Set(draft.warnings.map((w) => w.code))
  const text = draft.warnings
    .map((w) => w.text)
    .join(' ')
    .toLowerCase()
  // A warning counts only with the drawing behind it: the podium drawn as a room of its own,
  // the sketch or the main storey drawn at all.
  const backed = {
    'height-step': truth.rooms.every(
      (room, i) =>
        !room.heightStep || matches.some((m) => m.truth === i && m.iou >= 0.5),
    ),
    sketch: draft.kind === 'sketch' && draft.rooms.length > 0,
    'other-levels': draft.levelsOnSheet > 1 && draft.rooms.length > 0,
  }
  const warned = truth.expectedWarnings.length
    ? truth.expectedWarnings.every(
        (w) => (codes.has(w) || WARNING_WORDS[w].test(text)) && backed[w],
      )
    : null
  return {
    ok: true,
    kindOk: draft.kind === truth.kind,
    invented: plan ? null : draft.rooms.length > 0,
    warned,
    validPlan: plan ? product !== null : null,
    coverAfter: plan
      ? product
        ? coverIoU(truthRooms, product.rooms, W, H, CELL)
        : 0
      : null,
    cover: plan ? coverIoU(truthRooms, drawn, W, H, CELL) : null,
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
      truth.mmPerPixel === null
        ? null
        : scale === null
          ? 1
          : Math.abs(scale - truth.mmPerPixel) / truth.mmPerPixel,
    openingsFound: openings.truth ? openings.found / openings.truth : null,
    openingsPlaced: openings.truth
      ? openings.foundAnyType / openings.truth
      : null,
    openingsPrecision:
      openings.truth && openings.drawn
        ? openings.found / openings.drawn
        : openings.truth
          ? 0
          : null,
    doors: product
      ? doorDirections(
          truth.openings,
          truthRooms,
          product.doors,
          OPENING_REACH * Math.max(W, H),
        )
      : null,
  }
}

const rows: Row[] = []
const answersOf = (stage: string) =>
  readdirSync(join(dataset, 'runs', stage))
    .filter((f) => f.endsWith('.json'))
    .map((file) => {
      const [plan = '', ...rest] = file.replace(/\.json$/, '').split('.')
      const name = rest.join('.')
      return {
        path: join(dataset, 'runs', stage, file),
        plan,
        variant: name.replace(/\.r\d+$/, ''),
        round: `${stage}.${/\.r(\d+)$/.exec(name)?.[1] ?? '1'}`,
      }
    })
const own = answersOf(values.stage)
const ownVariants = new Set(own.map((a) => a.variant))
const answers = [
  ...(values.also
    ? answersOf(values.also).filter((a) => ownVariants.has(a.variant))
    : []),
  ...own,
]
for (const { path, plan, variant, round } of answers) {
  const answer = JSON.parse(readFileSync(path, 'utf8')) as {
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
  const draft = readDraft(answer.draft)
  rows.push({
    plan,
    variant,
    round,
    usd: answer.usd,
    seconds: answer.seconds,
    ...scoreOne(truth, draft, answer.frame, W, H),
  })
}

mkdirSync(join(dataset, 'scores'), { recursive: true })
writeFileSync(
  join(dataset, 'scores', `${values.stage}.json`),
  JSON.stringify(rows, null, 1),
)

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
  '| variant | answers | cover IoU | room IoU | rooms found | extra rooms | area error (median) | scale error (median) | openings found | openings in place (any type) | openings right of drawn | not-a-plan invented | warnings said and drawn | valid plan | cover after conversion | USD | s/answer |',
)
console.log(
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
)
for (const variant of [...new Set(rows.map((r) => r.variant))].sort()) {
  const r = rows.filter((x) => x.variant === variant)
  const floor = r.filter((x) => x.cover !== null)
  console.log(
    `| ${variant} | ${r.filter((x) => x.ok).length}/${r.length} | ${pct(mean(floor.map((x) => x.cover)))} | ${pct(mean(floor.map((x) => x.roomIoU)))} | ${pct(mean(floor.map((x) => x.found)))} | ${(mean(floor.map((x) => x.extra)) ?? 0).toFixed(1)} | ${pct(medianOrNull(r.map((x) => x.areaErr)))} | ${pct(medianOrNull(r.map((x) => x.scaleErr)))} | ${pct(mean(r.map((x) => x.openingsFound)))} | ${pct(mean(r.map((x) => x.openingsPlaced)))} | ${pct(mean(r.map((x) => x.openingsPrecision)))} | ${share(r.map((x) => x.invented))} | ${share(r.map((x) => x.warned))} | ${share(r.map((x) => x.validPlan))} | ${pct(mean(floor.map((x) => x.coverAfter)))} | ${r.reduce((s, x) => s + x.usd, 0).toFixed(2)} | ${Math.round(mean(r.map((x) => x.seconds)) ?? 0)} |`,
  )
}

// Doors: of the doors found, how many open the right way after conversion (summed over the plans).
console.log(
  '\n| variant | doors scored | opens into the right room | hinge on the right side (one leaf) | both right (one leaf) | made sliding |',
)
console.log('|---|---|---|---|---|---|')
for (const variant of [...new Set(rows.map((r) => r.variant))].sort()) {
  const sum = (key: keyof NonNullable<Row['doors']>) =>
    rows
      .filter((x) => x.variant === variant)
      .reduce((total, x) => total + (x.doors?.[key] ?? 0), 0)
  const of = (right: number, all: number) =>
    all ? `${right}/${all} (${pct(right / all)})` : '–'
  console.log(
    `| ${variant} | ${sum('into')} | ${of(sum('intoRight'), sum('into'))} | ${of(sum('hingeRight'), sum('hinge'))} | ${of(sum('bothRight'), sum('hinge'))} | ${sum('sliding')} |`,
  )
}

// Repeatability: each run's means, and how far one plan's cover moves between runs.
console.log(
  '\n| variant | run | cover IoU | room IoU | openings found | valid plan | USD |',
)
console.log('|---|---|---|---|---|---|---|')
for (const variant of [...new Set(rows.map((r) => r.variant))].sort()) {
  const r = rows.filter((x) => x.variant === variant)
  for (const round of [...new Set(r.map((x) => x.round))].sort()) {
    const one = r.filter((x) => x.round === round)
    const floor = one.filter((x) => x.cover !== null)
    console.log(
      `| ${variant} | ${round} | ${pct(mean(floor.map((x) => x.cover)))} | ${pct(mean(floor.map((x) => x.roomIoU)))} | ${pct(mean(one.map((x) => x.openingsFound)))} | ${share(one.map((x) => x.validPlan))} | ${one.reduce((s, x) => s + x.usd, 0).toFixed(2)} |`,
    )
  }
}
console.log('\n| variant | plan | cover per run | spread |')
console.log('|---|---|---|---|')
for (const variant of [...new Set(rows.map((r) => r.variant))].sort()) {
  const r = rows.filter((x) => x.variant === variant && x.cover !== null)
  for (const plan of [...new Set(r.map((x) => x.plan))].sort()) {
    const covers = r
      .filter((x) => x.plan === plan)
      .sort((a, b) => a.round.localeCompare(b.round))
      .map((x) => x.cover ?? 0)
    if (covers.length < 2) continue
    console.log(
      `| ${variant} | ${plan} | ${covers.map(pct).join(' ')} | ${pct(Math.max(...covers) - Math.min(...covers))} |`,
    )
  }
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2
}
function medianOrNull(xs: (number | null)[]): number | null {
  const v = xs.filter((x): x is number => x !== null)
  return v.length ? median(v) : null
}
