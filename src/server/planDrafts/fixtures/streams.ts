// Synthetic server-sent event streams of the Messages API, shaped as the API sends them, for the
// tests of S2 (the stream reader, the run, the object, the routes). Made up; no recorded answer
// of the model is committed.
import { SAMPLE_DRAFT } from './sampleDraft'

export const event = (type: string, data: Record<string, unknown>) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`

const start = (input = 21_000) =>
  event('message_start', {
    message: {
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      model: 'claude-opus-5-5',
      content: [],
      stop_reason: null,
      usage: {
        input_tokens: input,
        output_tokens: 1,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 0,
      },
    },
  })

const thinking = () =>
  event('content_block_start', {
    index: 0,
    content_block: { type: 'thinking', thinking: '', signature: '' },
  }) +
  event('ping', {}) +
  event('content_block_delta', {
    index: 0,
    delta: { type: 'thinking_delta', thinking: '' },
  }) +
  event('content_block_delta', {
    index: 0,
    delta: { type: 'signature_delta', signature: 'c2lnbmF0dXJl' },
  }) +
  event('content_block_stop', { index: 0 })

/** The text in pieces of `size` characters. */
const text = (answer: string, size = 40) => {
  let out = event('content_block_start', {
    index: 1,
    content_block: { type: 'text', text: '' },
  })
  for (let at = 0; at < answer.length; at += size)
    out += event('content_block_delta', {
      index: 1,
      delta: { type: 'text_delta', text: answer.slice(at, at + size) },
    })
  return out + event('content_block_stop', { index: 1 })
}

const end = (stopReason: string, output: number) =>
  event('message_delta', {
    delta: { stop_reason: stopReason, stop_sequence: null },
    usage: { output_tokens: output },
  }) + event('message_stop', {})

export const SAMPLE_ANSWER = JSON.stringify(SAMPLE_DRAFT)

/** A whole answer: thinking, the draft, `end_turn`; 21 000 tokens in, 4 000 out. */
export const fullStream = (answer = SAMPLE_ANSWER) =>
  start() + thinking() + text(answer) + end('end_turn', 4000)

/** The model declines: `refusal` with no text. */
export const refusalStream = () => start() + thinking() + end('refusal', 300)

/** The answer is cut at `max_tokens`. */
export const maxTokensStream = () =>
  start() +
  thinking() +
  text(SAMPLE_ANSWER.slice(0, 200)) +
  end('max_tokens', 16_000)

/** The body ends in the middle of the answer, before any `message_delta`. */
export const brokenStream = () =>
  start() + thinking() + text(SAMPLE_ANSWER.slice(0, 300))

/** The API reports an error inside a stream that had started. */
export const errorInStream = () =>
  start() +
  thinking() +
  event('error', { error: { type: 'overloaded_error', message: 'Overloaded' } })

/** The API reports an error before the model started. */
export const errorBeforeStart = () =>
  event('error', { error: { type: 'overloaded_error', message: 'Overloaded' } })

/** A body that gives `text` in pieces of `size` bytes, cut anywhere (also inside a character). */
export function bodyOf(
  source: string,
  size = 97,
  failAfter?: number,
): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(source)
  let at = 0
  return new ReadableStream({
    pull(controller) {
      if (failAfter !== undefined && at >= failAfter) {
        controller.error(new Error('connection reset'))
        return
      }
      if (at >= bytes.length) {
        controller.close()
        return
      }
      controller.enqueue(bytes.slice(at, at + size))
      at += size
    },
  })
}
