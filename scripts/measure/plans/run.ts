// S0: asks a model for a draft of each plan and keeps the answer, its usage and its cost.
// Stops before a call that could take the spend past BUDGET_USD.
//   pnpm tsx --env-file=.env.measure.local scripts/measure/plans/run.ts <dataset> \
//     --stage=1 --model=claude-opus-5-5 --effort=high --prompt=A --input=picture [--ids=n1,n2] [--repeat=1]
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
import type { PromptId } from './prompts'

const MAX_TOKENS = 32000
/** A page of a PDF is about 1600 tokens as a picture, plus its text; a picture at most 4784. */
const INPUT_ESTIMATE = { picture: 6000, pdf: 8000, both: 13000 }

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
  },
})
const model = values.model as ModelId
if (!values.stage || !(model in PRICES))
  throw new Error('--stage and a known --model are needed')
const effort = values.effort as 'low' | 'medium' | 'high' | 'xhigh'
const prompt = values.prompt as PromptId
const input = values.input as 'picture' | 'pdf' | 'both'
const key = process.env.ANTHROPIC_MEASURE_KEY
if (!key) throw new Error('ANTHROPIC_MEASURE_KEY is not set')
const client = new Anthropic({ apiKey: key })
const at = paths(dataset)
const ids = values.ids?.split(',')

for (const entry of readManifest(dataset)) {
  if (ids && !ids.includes(entry.id)) continue
  // The PDF forms are only for plans that came as a PDF.
  if (input !== 'picture' && !isPdf(entry)) continue
  for (let round = 1; round <= Number(values.repeat); round++) {
    const variant = `${model.replace('claude-', '')}.${effort}.${prompt}.${input}${round > 1 ? `.r${round}` : ''}`
    const out = at.run(values.stage, entry.id, variant)
    if (existsSync(out)) continue
    const worst = worstCaseOf(model, INPUT_ESTIMATE[input], MAX_TOKENS)
    const before = spent(at.ledger)
    if (before + worst > BUDGET_USD) {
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
    if (input !== 'pdf')
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: 'image/png',
          data: picture.toString('base64'),
        },
      })
    const frame =
      input === 'pdf'
        ? frameOf({ kind: 'pdf' })
        : frameOf({ kind: 'picture', width, height })
    content.push({ type: 'text', text: promptText(prompt, frame) })

    const started = Date.now()
    try {
      const stream = client.messages.stream({
        model,
        max_tokens: MAX_TOKENS,
        thinking: { type: 'adaptive' },
        output_config: { effort, format: zodOutputFormat(draftSchema) },
        messages: [{ role: 'user', content }],
      })
      const message = await stream.finalMessage()
      const seconds = (Date.now() - started) / 1000
      const usd = costOf(model, message.usage)
      record(at.ledger, {
        at: new Date().toISOString(),
        call: `${values.stage}/${entry.id}.${variant}`,
        model,
        usd,
        usage: message.usage,
      })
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
            usage: message.usage,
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
console.log(`spent so far: ${spent(at.ledger).toFixed(2)} of ${BUDGET_USD} USD`)

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
