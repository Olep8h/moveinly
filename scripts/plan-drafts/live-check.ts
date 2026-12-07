// One live call of the product's generation code (`readDraftRequest` and `generateDraft`, what
// the Durable Object runs) against the real Claude API, for a picture outside the repository.
// The picture is cut as the browser will (the whole sheet and four enlarged quarters,
// `scripts/measure/plans/tiles.ts`, macOS sips); the request goes through the same checks as the
// browser's. Prints only counts, the outcome, the tokens and the cost: never the plan or the
// answer. Costs about 0.15-0.3 USD.
//   pnpm exec tsx --env-file=.env.measure.local scripts/plan-drafts/live-check.ts <picture.png> [--ledger=<ledger.jsonl>]
// The key is read from ANTHROPIC_MEASURE_KEY (or ANTHROPIC_API_KEY) and never printed.
import { appendFileSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { fromDraft } from '#/domain'
import { generateDraft } from '#/server/planDrafts/generate'
import { PLAN_DRAFT_MODEL, TILE_ROLES } from '#/server/planDrafts/limits'
import { progressOf } from '#/server/planDrafts/progress'
import { readDraftRequest } from '#/server/planDrafts/request'
import { cutTiles } from '../measure/plans/tiles'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { ledger: { type: 'string' } },
})
const picturePath = positionals[0]
if (!picturePath)
  throw new Error('usage: live-check.ts <picture.png> [--ledger=<file>]')
const key = process.env.ANTHROPIC_MEASURE_KEY ?? process.env.ANTHROPIC_API_KEY
if (!key) throw new Error('ANTHROPIC_MEASURE_KEY is not set')

const picture = readFileSync(picturePath)
const [width, height] = [picture.readUInt32BE(16), picture.readUInt32BE(20)]
const quarters = cutTiles(picturePath, width, height, Infinity)
const body = {
  width,
  height,
  tiles: [
    {
      role: 'whole',
      mediaType: 'image/png',
      data: picture.toString('base64'),
      x: 0,
      y: 0,
      width,
      height,
    },
    ...quarters.map((tile, i) => ({
      role: TILE_ROLES[i + 1],
      mediaType: 'image/png',
      data: tile.png.toString('base64'),
      ...tile.rect,
    })),
  ],
}
const megabytes =
  body.tiles.reduce((sum, t) => sum + t.data.length, 0) / 2 ** 20
console.log(
  `request: ${body.tiles.length} tiles, ${megabytes.toFixed(1)} MB of base64`,
)
const input = readDraftRequest(JSON.parse(JSON.stringify(body)))
if (input === null) {
  console.log('the request checks refused it: nothing was sent')
  process.exit(1)
}

const started = Date.now()
const timing: { firstEvent: number | null } = { firstEvent: null }
const phases: string[] = []
let text = ''
const outcome = await generateDraft(input, {
  apiKey: key,
  fetch: (url, init) => fetch(url, init),
  listener: {
    onDelta: (phase, chunk) => {
      timing.firstEvent ??= Date.now()
      if (phases.at(-1) !== phase) phases.push(phase)
      text += chunk
    },
  },
})
const seconds = (Date.now() - started) / 1000
console.log(
  `outcome: ${outcome.kind}${outcome.kind === 'done' ? '' : ` (${outcome.error})`}`,
)
console.log(
  `phases: ${phases.join(' → ')}; first event after ${timing.firstEvent === null ? '-' : ((timing.firstEvent - started) / 1000).toFixed(0)} s; ${seconds.toFixed(0)} s in all`,
)
console.log(`progress at the end: ${JSON.stringify(progressOf(text))}`)
console.log(
  `tokens: ${outcome.usage?.input_tokens ?? '-'} in, ${outcome.usage?.output_tokens ?? '-'} out; cost ${(outcome.costMicroUsd / 1e6).toFixed(3)} USD`,
)
if (outcome.kind === 'done') {
  const result = fromDraft(outcome.draft, { width, height })
  console.log(
    `draft: ${outcome.draft.kind}, ${outcome.draft.rooms.length} rooms, ${outcome.draft.openings.length} openings, ${outcome.draft.warnings.length} warnings; conversion: ${result.status}`,
  )
}
if (values.ledger && outcome.usage)
  appendFileSync(
    values.ledger,
    `${JSON.stringify({
      at: new Date().toISOString(),
      call: 'live-check/s2',
      model: PLAN_DRAFT_MODEL,
      usd: outcome.costMicroUsd / 1e6,
      usage: outcome.usage,
    })}\n`,
  )
