import { describe, expect, it } from 'vitest'
import { readBodyText } from './bodyText'
import { bodyOf } from './fixtures/streams'

const request = (
  text: string,
  size = 7,
  headers: Record<string, string> = {},
) =>
  new Request('https://plan-draft-run/start', {
    method: 'POST',
    body: bodyOf(text, size),
    headers,
    // @ts-expect-error: Node needs it for a streamed body; the DOM types do not know it.
    duplex: 'half',
  })

describe('readBodyText', () => {
  it('reads a body that comes in pieces, also cut inside a character', async () => {
    const text = JSON.stringify({ note: 'Obývací pokoj 18,2 m² ✓' })
    expect(await readBodyText(request(text, 3), 1000)).toBe(text)
  })

  it('is null past the limit, by its stated length or by what came', async () => {
    expect(await readBodyText(request('x'.repeat(101)), 100)).toBeNull()
    expect(
      await readBodyText(request('x', 7, { 'content-length': '101' }), 100),
    ).toBeNull()
  })

  it('is empty without a body', async () => {
    expect(
      await readBodyText(new Request('https://plan-draft-run/start'), 100),
    ).toBe('')
  })
})
