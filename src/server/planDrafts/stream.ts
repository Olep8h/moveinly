// Reads the Messages API's server-sent events from a fetch body: the thinking and text as they
// come, the usage (from `message_start`, then the running totals of `message_delta`), the stop
// reason, and whether the stream ended or broke. Every event is checked with Zod; an event of a
// kind we do not know is passed over.
import { z } from 'zod'
import type { Usage } from './cost'

const usageSchema = z.object({
  input_tokens: z.number().optional(),
  output_tokens: z.number().optional(),
  cache_creation_input_tokens: z.number().nullable().optional(),
  cache_read_input_tokens: z.number().nullable().optional(),
})

const eventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('message_start'),
    message: z.object({ usage: usageSchema.optional() }),
  }),
  z.object({
    type: z.literal('content_block_start'),
    content_block: z.object({ type: z.string() }),
  }),
  z.object({
    type: z.literal('content_block_delta'),
    delta: z.discriminatedUnion('type', [
      z.object({ type: z.literal('text_delta'), text: z.string() }),
      z.object({ type: z.literal('thinking_delta'), thinking: z.string() }),
      z.object({ type: z.literal('signature_delta') }),
      z.object({ type: z.literal('input_json_delta') }),
    ]),
  }),
  z.object({
    type: z.literal('message_delta'),
    delta: z.object({ stop_reason: z.string().nullable().optional() }),
    usage: usageSchema.optional(),
  }),
  z.object({ type: z.literal('message_stop') }),
  z.object({
    type: z.literal('error'),
    error: z.object({ type: z.string() }),
  }),
])

export type StreamPhase = 'thinking' | 'writing'

export interface StreamResult {
  /** `message_start` came: the model started. */
  started: boolean
  /** `message_stop` came. */
  ended: boolean
  stopReason: string | null
  /** The answer's text (the JSON of the draft). */
  text: string
  /** The last usage the stream reported; null when it reported none. */
  usage: Usage | null
  /** True when `message_delta` gave the final output count. */
  finalUsage: boolean
  /** An error event's type, or `broken` when the body failed or ended early. */
  error: string | null
}

export interface StreamListener {
  /** The model thinks or writes; `chunk` is the answer's next text while it writes. */
  onDelta?: (phase: StreamPhase, chunk: string) => void
}

export async function readMessageStream(
  body: ReadableStream<Uint8Array>,
  listener: StreamListener = {},
): Promise<StreamResult> {
  const result: StreamResult = {
    started: false,
    ended: false,
    stopReason: null,
    text: '',
    usage: null,
    finalUsage: false,
    error: null,
  }
  const decoder = new TextDecoder()
  const reader = body.getReader()
  let buffer = ''
  let data: string[] = []
  const dispatch = () => {
    if (data.length > 0) apply(result, data.join('\n'), listener)
    data = []
  }
  const takeLines = () => {
    let newline = buffer.indexOf('\n')
    while (newline !== -1) {
      const line = buffer.slice(0, newline).replace(/\r$/, '')
      buffer = buffer.slice(newline + 1)
      if (line === '') dispatch()
      else if (line.startsWith('data:'))
        data.push(line.slice(5).replace(/^ /, ''))
      newline = buffer.indexOf('\n')
    }
  }
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      takeLines()
    }
    buffer += decoder.decode()
    takeLines()
    if (buffer.startsWith('data:')) data.push(buffer.slice(5).trim())
    dispatch()
  } catch {
    result.error ??= 'broken'
  }
  if (!result.ended && result.error === null) result.error = 'broken'
  return result
}

function apply(result: StreamResult, json: string, listener: StreamListener) {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return
  }
  const parsed = eventSchema.safeParse(raw)
  if (!parsed.success) return
  const event = parsed.data
  switch (event.type) {
    case 'message_start':
      result.started = true
      if (event.message.usage) result.usage = merge(null, event.message.usage)
      return
    case 'content_block_start':
      if (event.content_block.type === 'thinking')
        listener.onDelta?.('thinking', '')
      else if (event.content_block.type === 'text')
        listener.onDelta?.('writing', '')
      return
    case 'content_block_delta':
      if (event.delta.type === 'text_delta') {
        result.text += event.delta.text
        listener.onDelta?.('writing', event.delta.text)
      } else if (event.delta.type === 'thinking_delta')
        listener.onDelta?.('thinking', '')
      return
    case 'message_delta':
      if (event.delta.stop_reason != null)
        result.stopReason = event.delta.stop_reason
      if (event.usage) {
        result.usage = merge(result.usage, event.usage)
        if (event.usage.output_tokens !== undefined) result.finalUsage = true
      }
      return
    case 'message_stop':
      result.ended = true
      return
    case 'error':
      result.error = event.error.type
      return
  }
}

/** `message_delta`'s counts are running totals: each one given replaces the one before. */
function merge(before: Usage | null, next: z.infer<typeof usageSchema>): Usage {
  return {
    input_tokens: next.input_tokens ?? before?.input_tokens ?? 0,
    output_tokens: next.output_tokens ?? before?.output_tokens ?? 0,
    cache_creation_input_tokens:
      next.cache_creation_input_tokens ??
      before?.cache_creation_input_tokens ??
      0,
    cache_read_input_tokens:
      next.cache_read_input_tokens ?? before?.cache_read_input_tokens ?? 0,
  }
}
