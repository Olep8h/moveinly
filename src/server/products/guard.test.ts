import { describe, expect, it } from 'vitest'
import { mayLookUp } from './guard'
import type { RateLimiter } from './guard'

const from = (origin: string | null, ip: string | null = '203.0.113.7') => ({
  origin,
  host: 'app.example',
  ip,
})
/** Lets `allowed` requests through per key, then refuses. */
function limiter(allowed: number): RateLimiter & { keys: string[] } {
  const keys: string[] = []
  return {
    keys,
    limit: ({ key }) => {
      keys.push(key)
      return Promise.resolve({
        success: keys.filter((used) => used === key).length <= allowed,
      })
    },
  }
}

describe('mayLookUp', () => {
  it('answers only the pages of the app itself', async () => {
    expect(await mayLookUp(from('https://app.example'), null)).toBe('ok')
    expect(await mayLookUp(from('http://app.example'), null)).toBe('ok')
    expect(await mayLookUp(from('https://evil.example'), null)).toBe(
      'forbidden',
    )
    expect(
      await mayLookUp(from('https://app.example.evil.example'), null),
    ).toBe('forbidden')
    expect(await mayLookUp(from(null), null)).toBe('forbidden')
    expect(await mayLookUp(from('null'), null)).toBe('forbidden')
    expect(
      await mayLookUp(
        { origin: 'https://app.example', host: null, ip: null },
        null,
      ),
    ).toBe('forbidden')
  })

  it('lets one address ask only so often, and counts each address on its own', async () => {
    const limit = limiter(2)
    expect(await mayLookUp(from('https://app.example'), limit)).toBe('ok')
    expect(await mayLookUp(from('https://app.example'), limit)).toBe('ok')
    expect(await mayLookUp(from('https://app.example'), limit)).toBe(
      'slow-down',
    )
    expect(
      await mayLookUp(from('https://app.example', '198.51.100.9'), limit),
    ).toBe('ok')
    // A request from another site is not even counted.
    await mayLookUp(from('https://evil.example'), limit)
    expect(limit.keys).toHaveLength(4)
  })

  it('still answers when the limiter itself fails', async () => {
    const broken: RateLimiter = {
      limit: () => Promise.reject(new Error('down')),
    }
    expect(await mayLookUp(from('https://app.example'), broken)).toBe('ok')
  })
})
