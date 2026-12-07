import { describe, expect, it } from 'vitest'
import { readMessageStream } from './stream'
import {
  SAMPLE_ANSWER,
  bodyOf,
  brokenStream,
  errorBeforeStart,
  errorInStream,
  fullStream,
  maxTokensStream,
  refusalStream,
} from './fixtures/streams'
import type { StreamPhase } from './stream'

describe('readMessageStream', () => {
  it('reads a whole answer: the text, the usage and the stop reason', async () => {
    const phases: StreamPhase[] = []
    let written = ''
    const result = await readMessageStream(bodyOf(fullStream()), {
      onDelta: (phase, chunk) => {
        if (phases.at(-1) !== phase) phases.push(phase)
        written += chunk
      },
    })
    expect(result).toEqual({
      started: true,
      ended: true,
      stopReason: 'end_turn',
      text: SAMPLE_ANSWER,
      usage: {
        input_tokens: 21_000,
        output_tokens: 4000,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 0,
      },
      finalUsage: true,
      error: null,
    })
    expect(phases).toEqual(['thinking', 'writing'])
    expect(written).toBe(SAMPLE_ANSWER)
  })

  it('reads the same however the body is cut', async () => {
    for (const size of [1, 3, 64, 100_000]) {
      const result = await readMessageStream(bodyOf(fullStream(), size))
      expect(result.text).toBe(SAMPLE_ANSWER)
      expect(result.ended).toBe(true)
    }
  })

  it('reads CRLF line ends', async () => {
    const result = await readMessageStream(
      bodyOf(fullStream().replaceAll('\n', '\r\n')),
    )
    expect(result.text).toBe(SAMPLE_ANSWER)
    expect(result.stopReason).toBe('end_turn')
  })

  it('reports a refusal', async () => {
    const result = await readMessageStream(bodyOf(refusalStream()))
    expect(result).toMatchObject({
      started: true,
      ended: true,
      stopReason: 'refusal',
      text: '',
      error: null,
    })
    expect(result.usage?.output_tokens).toBe(300)
  })

  it('reports an answer cut at max_tokens', async () => {
    const result = await readMessageStream(bodyOf(maxTokensStream()))
    expect(result.stopReason).toBe('max_tokens')
    expect(result.text).toBe(SAMPLE_ANSWER.slice(0, 200))
  })

  it('reports a stream that ends early as broken, with the usage it had', async () => {
    const result = await readMessageStream(bodyOf(brokenStream()))
    expect(result).toMatchObject({
      started: true,
      ended: false,
      stopReason: null,
      finalUsage: false,
      error: 'broken',
    })
    expect(result.usage).toMatchObject({
      input_tokens: 21_000,
      output_tokens: 1,
    })
  })

  it('reports a body that fails as broken', async () => {
    const result = await readMessageStream(bodyOf(fullStream(), 50, 500))
    expect(result.error).toBe('broken')
    expect(result.started).toBe(true)
  })

  it('reports an error event, after the start or before it', async () => {
    expect(await readMessageStream(bodyOf(errorInStream()))).toMatchObject({
      started: true,
      error: 'overloaded_error',
    })
    expect(await readMessageStream(bodyOf(errorBeforeStart()))).toMatchObject({
      started: false,
      error: 'overloaded_error',
    })
  })

  it('passes over events it does not know and data that is not JSON', async () => {
    const extra =
      'event: something_new\ndata: {"type":"something_new"}\n\n: a comment\n\ndata: not json\n\n'
    const result = await readMessageStream(bodyOf(extra + fullStream()))
    expect(result.text).toBe(SAMPLE_ANSWER)
  })
})
