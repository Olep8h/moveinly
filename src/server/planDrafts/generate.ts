// One call to the model for a draft, from the request to an outcome: what the person gets, whether
// it counts, and what it cost. The Durable Object runs it (`runObject.ts`), and so does the live
// check (`scripts/plan-drafts/live-check.ts`). Plain `fetch` and Zod, no SDK.
import { draftSchema } from '#/domain'
import { costMicroUsdOf } from './cost'
import { PLAN_DRAFT_MAX_TOKENS } from './limits'
import { messageBody } from './messageBody'
import { outcomeOf } from './outcome'
import { readMessageStream } from './stream'
import type { Draft } from '#/domain'
import type { Usage } from './cost'
import type { DraftInput } from './request'
import type { StreamListener, StreamResult } from './stream'

export const MESSAGES_URL = 'https://api.anthropic.com/v1/messages'
export const ANTHROPIC_VERSION = '2023-06-01'

export type DraftOutcome =
  /** A draft (also "not a plan"): counted. */
  | { kind: 'done'; draft: Draft; usage: Usage; costMicroUsd: number }
  /** The model started and gave nothing usable: counted. */
  | {
      kind: 'failed'
      error: string
      usage: Usage | null
      costMicroUsd: number
    }
  /** The model never started: given back. */
  | {
      kind: 'refunded'
      error: string
      usage: Usage | null
      costMicroUsd: number
    }

export interface GenerateDeps {
  apiKey: string
  fetch: (input: string, init: RequestInit) => Promise<Response>
  listener?: StreamListener
  /** Gives up the call (a stream cut by it counts as broken). */
  signal?: AbortSignal
}

/** An error answer is read up to this many characters. */
const ERROR_BODY_CHARS = 4096

export async function generateDraft(
  input: DraftInput,
  deps: GenerateDeps,
): Promise<DraftOutcome> {
  let response: Response
  try {
    response = await deps.fetch(MESSAGES_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': deps.apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify(messageBody(input)),
      signal: deps.signal,
    })
  } catch {
    return { kind: 'refunded', error: 'network', usage: null, costMicroUsd: 0 }
  }
  if (!response.ok || response.body === null) {
    const text = await response.text().catch(() => '')
    const { error } = outcomeOf(
      response.status,
      text.slice(0, ERROR_BODY_CHARS),
    )
    return { kind: 'refunded', error, usage: null, costMicroUsd: 0 }
  }
  return outcomeOfStream(
    await readMessageStream(response.body, deps.listener ?? {}),
  )
}

/** What a stream that began comes to (S2 decision 4). */
export function outcomeOfStream(result: StreamResult): DraftOutcome {
  // An error before the model's first event: it never started, nothing is counted.
  if (!result.started)
    return {
      kind: 'refunded',
      error: `stream-${result.error ?? 'empty'}`,
      usage: null,
      costMicroUsd: 0,
    }
  // Without the final count of output tokens, the cap counts every token the call could write.
  const usage = result.usage ?? { input_tokens: 0, output_tokens: 0 }
  const costMicroUsd = costMicroUsdOf(
    result.finalUsage
      ? usage
      : { ...usage, output_tokens: PLAN_DRAFT_MAX_TOKENS },
  )
  const failed = (error: string): DraftOutcome => ({
    kind: 'failed',
    error,
    usage: result.usage,
    costMicroUsd,
  })
  if (result.error !== null || !result.ended)
    return failed(`stream-${result.error ?? 'broken'}`)
  if (result.stopReason === 'refusal') return failed('refusal')
  if (result.stopReason === 'max_tokens') return failed('max-tokens')
  if (result.stopReason !== 'end_turn')
    return failed(`stop-${result.stopReason ?? 'none'}`)
  const draft = draftSchema.safeParse(safeJson(result.text))
  if (!draft.success) return failed('schema')
  return { kind: 'done', draft: draft.data, usage, costMicroUsd }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
