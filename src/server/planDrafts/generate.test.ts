import { describe, expect, it } from 'vitest'
import { DRAFT_JSON_SCHEMA } from './draftJsonSchema'
import { generateDraft } from './generate'
import { readDraftRequest } from './request'
import { SAMPLE_DRAFT } from './fixtures/sampleDraft'
import { requestBody } from './fixtures/request'
import { standInFetch } from './fixtures/fetch'
import {
  brokenStream,
  errorBeforeStart,
  errorInStream,
  fullStream,
  maxTokensStream,
  refusalStream,
} from './fixtures/streams'
import type { DraftInput } from './request'

const input = readDraftRequest(requestBody()) as DraftInput

describe('generateDraft', () => {
  it('asks the model as the measurement’s chosen variant did', async () => {
    const stand = standInFetch({ stream: fullStream() })
    await generateDraft(input, { apiKey: 'test-key', fetch: stand.fetch })
    const [call] = stand.calls
    expect(call.url).toBe('https://api.anthropic.com/v1/messages')
    expect(call.headers).toMatchObject({
      'x-api-key': 'test-key',
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    })
    expect(call.body).toMatchObject({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      output_config: {
        effort: 'high',
        format: { type: 'json_schema', schema: DRAFT_JSON_SCHEMA },
      },
      stream: true,
    })
    const [message] = call.body.messages as Array<{
      role: string
      content: Array<Record<string, unknown>>
    }>
    expect(message.role).toBe('user')
    expect(message.content.map((block) => block.type)).toEqual([
      'text',
      'image',
      'text',
      'image',
      'text',
      'image',
      'text',
      'image',
      'text',
      'image',
      'text',
    ])
    expect(message.content[0].text).toBe(
      'Picture 1: the whole sheet, 1000 × 800 px.',
    )
    expect(message.content[1].source).toEqual({
      type: 'base64',
      media_type: 'image/png',
      data: input.tiles[0].data,
    })
    expect(message.content[4].text).toBe(
      'Picture 3: the top-right quarter, from x 450, y 0, 550 × 440 px of picture 1, shown 2.00 times larger.',
    )
    expect(String(message.content[10].text)).toContain('(1000 × 800)')
  })

  it('sends the instructions to be cached only when asked to', async () => {
    const stand = standInFetch({ stream: fullStream() })
    const deps = { apiKey: 'k', fetch: stand.fetch }
    await generateDraft(input, deps)
    await generateDraft(input, { ...deps, cacheInstructions: true })
    expect(stand.calls[0].body.system).toBeUndefined()
    expect(stand.calls[1].body.system).toEqual([
      expect.objectContaining({ cache_control: { type: 'ephemeral' } }),
    ])
  })

  it('gives the draft of a whole answer, counted, with its cost', async () => {
    const stand = standInFetch({ stream: fullStream() })
    expect(
      await generateDraft(input, { apiKey: 'k', fetch: stand.fetch }),
    ).toEqual({
      kind: 'done',
      draft: SAMPLE_DRAFT,
      usage: {
        input_tokens: 21_000,
        output_tokens: 4000,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 0,
      },
      costMicroUsd: 21_000 * 4 + 4000 * 20,
    })
  })

  it('gives "not a plan" as a draft too', async () => {
    const notAPlan = {
      ...SAMPLE_DRAFT,
      kind: 'not-a-plan',
      rooms: [],
      openings: [],
    }
    const stand = standInFetch({ stream: fullStream(JSON.stringify(notAPlan)) })
    const outcome = await generateDraft(input, {
      apiKey: 'k',
      fetch: stand.fetch,
    })
    expect(outcome.kind).toBe('done')
  })

  it.each([
    ['a refusal', refusalStream(), 'refusal', 21_000 * 4 + 300 * 20],
    ['max_tokens', maxTokensStream(), 'max-tokens', 21_000 * 4 + 16_000 * 20],
    [
      'an answer that fails the schema',
      fullStream('{"rooms": 3}'),
      'schema',
      21_000 * 4 + 4000 * 20,
    ],
    [
      'a stream that breaks',
      brokenStream(),
      'stream-broken',
      21_000 * 4 + 16_000 * 20,
    ],
    [
      'an error in the stream',
      errorInStream(),
      'stream-overloaded_error',
      21_000 * 4 + 16_000 * 20,
    ],
  ])('counts %s as failed, at its cost', async (_name, stream, error, cost) => {
    const stand = standInFetch({ stream })
    const outcome = await generateDraft(input, {
      apiKey: 'k',
      fetch: stand.fetch,
    })
    expect(outcome).toMatchObject({ kind: 'failed', error, costMicroUsd: cost })
  })

  it('counts a body cut by the network as failed', async () => {
    const stand = standInFetch({ stream: fullStream(), failAfter: 1000 })
    const outcome = await generateDraft(input, {
      apiKey: 'k',
      fetch: stand.fetch,
    })
    expect(outcome).toMatchObject({ kind: 'failed', error: 'stream-broken' })
  })

  it.each([
    ['an overloaded API', { status: 529, text: '' }, 'overloaded'],
    ['a rate limit', { status: 429, text: '' }, 'rate-limited'],
    [
      'the Console’s spend limit',
      {
        status: 400,
        text: JSON.stringify({
          type: 'error',
          error: {
            type: 'invalid_request_error',
            message: 'API usage limits reached',
          },
        }),
      },
      'spend-limit',
    ],
    ['a network error', { network: true as const }, 'network'],
    [
      'an error before the model started',
      { stream: errorBeforeStart() },
      'stream-overloaded_error',
    ],
  ])('gives back %s', async (_name, answer, error) => {
    const stand = standInFetch(answer)
    expect(
      await generateDraft(input, { apiKey: 'k', fetch: stand.fetch }),
    ).toEqual({
      kind: 'refunded',
      error,
      usage: null,
      costMicroUsd: 0,
    })
  })

  it('lets go of the tiles once the request is built, before the answer comes', async () => {
    const job = { input: readDraftRequest(requestBody()) }
    const seen: Array<unknown> = []
    const stand = standInFetch({ stream: fullStream() })
    await generateDraft(job, {
      apiKey: 'k',
      fetch: (url, init) => {
        seen.push(job.input)
        return stand.fetch(url, init)
      },
    })
    expect(seen).toEqual([null])
    expect(stand.calls).toHaveLength(1)
  })

  it('tells the listener when the model thinks and writes', async () => {
    const stand = standInFetch({ stream: fullStream() })
    const phases = new Set<string>()
    await generateDraft(input, {
      apiKey: 'k',
      fetch: stand.fetch,
      listener: { onDelta: (phase) => phases.add(phase) },
    })
    expect([...phases]).toEqual(['thinking', 'writing'])
  })
})
