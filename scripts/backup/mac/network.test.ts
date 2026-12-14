import { describe, expect, it, vi } from 'vitest'
import { waitForNetwork } from './network'

const pause = () => Promise.resolve()

describe('waiting for the network', () => {
  it('takes any answer, a refusal too', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 403 }))
    expect(await waitForNetwork('https://r2.example', fetcher, pause)).toBe(
      true,
    )
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('tries again until there is one', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValue(new Response())
    expect(await waitForNetwork('https://r2.example', fetcher, pause)).toBe(
      true,
    )
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it('gives up in the end, so the job can fail and say so', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('fetch failed')
    })
    expect(await waitForNetwork('https://r2.example', fetcher, pause)).toBe(
      false,
    )
  })
})
