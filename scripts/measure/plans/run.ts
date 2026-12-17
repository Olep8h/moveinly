// S0: asks a model for a draft of each plan and keeps the answer, its usage and its cost.
// Stops before a call that could take the spend past BUDGET_USD (S0), or, with --budget=<usd>, past
// what was spent before this run plus that much (a regression run).
//   pnpm tsx --env-file=.env.measure.local scripts/measure/plans/run.ts <dataset> \
//     --stage=1 --model=claude-opus-5-5 --effort=high --prompt=A --input=picture [--tool=zoom | --tiles [--tile-cap=<n>|none]] [--ids=n1,n2] [--repeat=1 | --rounds=2,3] [--budget=<usd>] [--locale=en|cs]
// --locale names the language of the warnings' sentences, as the browser does (English by default).
// The key is read from ANTHROPIC_MEASURE_KEY and never printed.
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { datasetArg, isPdf, paths, readManifest } from './dataset'
import { draftSchema } from './draft'
import {
  BUDGET_USD,
  PRICES,
  costOf,
  record,
  spent,
  worstCaseOf,
} from './ledger'
import type { ModelId } from './ledger'
import { frameOf, promptText } from './prompts'
import {
  MAX_ZOOMS,
  ZOOM_NOTE,
  ZOOM_TOOL,
  clampRect,
  zoomInput,
  zoomInto,
} from './zoom'
import type { PromptId } from './prompts'
import { DEFAULT_MAX_FACTOR, TILES_NOTE, cutTiles } from './tiles'
import {
  DRAFT_INSTRUCTIONS,
  languageNote,
  sheetNote,
  tileCaption,
  wholeCaption,
} from '#/server/planDrafts/prompt'
import { DRAFT_LOCALES } from '#/server/planDrafts/limits'
import type { DraftLocale } from '#/server/planDrafts/limits'

/** Stage 3 lowered it from 32000: no answer has used more than 5000 tokens, and the budget check counts all of it. */
const MAX_TOKENS = 16000
/** A page of a PDF is about 1600 tokens as a picture, plus its text; a picture at most 4784. */
const INPUT_ESTIMATE = { picture: 6000, pdf: 8000, both: 13000 }
/** The whole view and four quarters, each at most 4784 tokens, and the prompt. */
const TILES_ESTIMATE = 27000

const dataset = datasetArg()
const { values } = parseArgs({
  args: process.argv.slice(3),
  options: {
    stage: { type: 'string' },
    model: { type: 'string' },
    effort: { type: 'string', default: 'high' },
    prompt: { type: 'string', default: 'A' },
    input: { type: 'string', default: 'picture' },
    ids: { type: 'string' },
    repeat: { type: 'string', default: '1' },
    tool: { type: 'string' },
    tiles: { type: 'boolean', default: false },
    'tile-cap': { type: 'string' },
    rounds: { type: 'string' },
    budget: { type: 'string' },
    locale: { type: 'string', default: 'en' },
    cached: { type: 'boolean', default: false },
  },
})
const model = values.model as ModelId
const locale = values.locale as DraftLocale
if (!DRAFT_LOCALES.includes(locale))
  throw new Error(`--locale is one of ${DRAFT_LOCALES.join(', ')}`)
if (!values.stage || !(model in PRICES))
  throw new Error('--stage and a known --model are needed')
const effort = values.effort as 'low' | 'medium' | 'high' | 'xhigh'
const prompt = values.prompt as PromptId
const input = values.input as 'picture' | 'pdf' | 'both'
const key = process.env.ANTHROPIC_MEASURE_KEY
if (!key) throw new Error('ANTHROPIC_MEASURE_KEY is not set')
const client = new Anthropic({ apiKey: key })
const at = paths(dataset)
const allowance = values.budget === undefined ? null : Number(values.budget)
if (allowance !== null && !(allowance > 0))
  throw new Error('--budget must be a positive number')
const limit = allowance === null ? BUDGET_USD : spent(at.ledger) + allowance
const ids = values.ids?.split(',')
const zoom = values.tool === 'zoom'
if (values.tool && !zoom) throw new Error('--tool can only be zoom')
const tiles = values.tiles
const capArg = values['tile-cap']
const tileCap =
  capArg === undefined
    ? DEFAULT_MAX_FACTOR
    : capArg === 'none'
      ? Infinity
      : Number(capArg)
if (!(tileCap >= 1))
  throw new Error('--tile-cap is a number of at least 1, or none')
const tilesSuffix = !tiles
  ? ''
  : capArg === undefined
    ? '.tiles'
    : `.tiles-cap${capArg}`
if ((zoom || tiles) && input !== 'picture')
  throw new Error('zoom and tiles work on the picture only')
// The product's request with PLAN_DRAFTS_CACHE on: the instructions first, through the cache.
const cached = values.cached
if (cached && (!tiles || prompt !== 'A'))
  throw new Error("--cached is the product's request: prompt A with --tiles")
if (zoom && tiles) throw new Error('zoom or tiles, not both')
const rounds = values.rounds
  ? values.rounds.split(',').map(Number)
  : Array.from({ length: Number(values.repeat) }, (_, i) => i + 1)
const inputEstimate = tiles ? TILES_ESTIMATE : INPUT_ESTIMATE[input]
/** Each look adds an enlarged part (about 3300 tokens) to what the next request sends. */
const ZOOM_TOKENS = 3300

for (const entry of readManifest(dataset)) {
  if (ids && !ids.includes(entry.id)) continue
  // The PDF forms are only for plans that came as a PDF.
  if (input !== 'picture' && !isPdf(entry)) continue
  for (const round of rounds) {
    const variant = `${model.replace('claude-', '')}.${effort}.${prompt}.${input}${zoom ? '.zoom' : ''}${tilesSuffix}${cached ? '.cached' : ''}${round > 1 ? `.r${round}` : ''}`
    const out = at.run(values.stage, entry.id, variant)
    if (existsSync(out)) continue
    const worst = worstCaseOf(model, inputEstimate, MAX_TOKENS)
    const before = spent(at.ledger)
    if (before + worst > limit) {
      console.log(
        `stop: spent ${before.toFixed(2)} USD, the next call could reach ${(before + worst).toFixed(2)}`,
      )
      process.exit(0)
    }
    const picture = readFileSync(at.picture(entry.id))
    const [width, height] = [picture.readUInt32BE(16), picture.readUInt32BE(20)]
    const content: Anthropic.ContentBlockParam[] = []
    if (input !== 'picture')
      content.push({
        type: 'document',
        source: {
          type: 'base64',
          media_type: 'application/pdf',
          data: readFileSync(at.page(entry.id)).toString('base64'),
        },
      })
    if (tiles)
      content.push({
        type: 'text',
        text: wholeCaption(width, height),
      })
    if (input !== 'pdf')
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: 'image/png',
          data: picture.toString('base64'),
        },
      })
    if (tiles)
      for (const [i, tile] of cutTiles(
        at.picture(entry.id),
        width,
        height,
        tileCap,
      ).entries())
        content.push(
          {
            type: 'text',
            text: tileCaption(i, tile.name, tile.rect, tile.factor),
          },
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/png',
              data: tile.png.toString('base64'),
            },
          },
        )
    const frame =
      input === 'pdf'
        ? frameOf({ kind: 'pdf' })
        : frameOf({ kind: 'picture', width, height })
    content.push({
      type: 'text',
      text: cached
        ? sheetNote(width, height, locale)
        : promptText(prompt, frame) +
          (zoom ? ZOOM_NOTE : '') +
          (tiles ? TILES_NOTE : '') +
          languageNote(locale),
    })

    const started = Date.now()
    try {
      const messages: Anthropic.MessageParam[] = [{ role: 'user', content }]
      const total = {
        input_tokens: 0,
        output_tokens: 0,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 0,
      }
      let usd = 0
      let looks = 0
      let message: Anthropic.Message
      for (;;) {
        const worstNow = worstCaseOf(
          model,
          inputEstimate + looks * ZOOM_TOKENS,
          MAX_TOKENS,
        )
        if (spent(at.ledger) + worstNow > limit)
          throw new Error('budget: the next request could pass the limit')
        const stream = client.messages.stream({
          model,
          max_tokens: MAX_TOKENS,
          thinking: { type: 'adaptive' },
          output_config: { effort, format: zodOutputFormat(draftSchema) },
          messages,
          ...(cached && {
            system: [
              {
                type: 'text' as const,
                text: DRAFT_INSTRUCTIONS,
                cache_control: { type: 'ephemeral' as const },
              },
            ],
          }),
          ...(zoom
            ? {
                tools: [ZOOM_TOOL],
                cache_control: { type: 'ephemeral' as const },
              }
            : {}),
        })
        message = await stream.finalMessage()
        const callUsd = costOf(model, message.usage)
        usd += callUsd
        total.input_tokens += message.usage.input_tokens
        total.output_tokens += message.usage.output_tokens
        total.cache_creation_input_tokens +=
          message.usage.cache_creation_input_tokens ?? 0
        total.cache_read_input_tokens +=
          message.usage.cache_read_input_tokens ?? 0
        record(at.ledger, {
          at: new Date().toISOString(),
          call: `${values.stage}/${entry.id}.${variant}`,
          model,
          usd: callUsd,
          usage: message.usage,
        })
        if (message.stop_reason !== 'tool_use') break
        // The whole turn goes back as it came (thinking included); one result per call.
        messages.push({ role: 'assistant', content: message.content })
        const results: Anthropic.ToolResultBlockParam[] = []
        for (const block of message.content) {
          if (block.type !== 'tool_use') continue
          const asked = zoomInput.safeParse(block.input)
          if (block.name !== 'zoom' || !asked.success) {
            results.push({
              type: 'tool_result',
              tool_use_id: block.id,
              is_error: true,
              content: 'Give x, y, width and height as numbers.',
            })
          } else if (looks >= MAX_ZOOMS) {
            results.push({
              type: 'tool_result',
              tool_use_id: block.id,
              is_error: true,
              content: 'No zoom left: give the answer now.',
            })
          } else {
            looks++
            const rect = clampRect(asked.data, width, height)
            const { png, factor } = zoomInto(at.picture(entry.id), rect)
            results.push({
              type: 'tool_result',
              tool_use_id: block.id,
              content: [
                {
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: 'image/png',
                    data: png.toString('base64'),
                  },
                },
                {
                  type: 'text',
                  text: `The picture from x ${rect.x}, y ${rect.y}, ${rect.width} × ${rect.height} px, shown ${factor.toFixed(2)} times larger. Answer in the full picture's pixels.`,
                },
              ],
            })
          }
        }
        messages.push({ role: 'user', content: results })
      }
      const seconds = (Date.now() - started) / 1000
      const text = message.content
        .flatMap((block) => (block.type === 'text' ? [block.text] : []))
        .join('')
      const parsed =
        message.stop_reason === 'end_turn'
          ? draftSchema.safeParse(safeJson(text))
          : null
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(
        out,
        JSON.stringify(
          {
            plan: entry.id,
            model,
            effort,
            prompt,
            input,
            frame:
              input === 'pdf'
                ? { kind: 'pdf' }
                : { kind: 'picture', width, height },
            stopReason: message.stop_reason,
            seconds,
            usd,
            usage: total,
            zooms: looks,
            tiles,
            locale,
            draft: parsed?.success ? parsed.data : null,
            raw: parsed?.success ? undefined : text.slice(0, 4000),
          },
          null,
          1,
        ),
      )
      console.log(
        `${entry.id} ${variant}: ${message.stop_reason}, ${seconds.toFixed(0)} s, ${usd.toFixed(3)} USD, ${parsed?.success ? `${parsed.data.rooms.length} rooms` : 'no draft'}`,
      )
    } catch (error) {
      // Nothing is written, so the call is tried again on the next run; the error never holds the key.
      console.log(
        `${entry.id} ${variant}: failed: ${error instanceof Anthropic.APIError ? `${error.status} ${error.name}` : String(error)}`,
      )
    }
  }
}
console.log(
  `spent so far: ${spent(at.ledger).toFixed(2)} USD, this run's limit ${limit.toFixed(2)}`,
)

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
