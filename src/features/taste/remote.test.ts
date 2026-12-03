import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { track } from '#/features/events/track'
import { tasteOf } from './remote'
import type { TasteAnswers } from '#/domain'

vi.mock('#/features/events/track', () => ({ track: vi.fn() }))

const answers = {} as TasteAnswers
const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.mocked(track).mockClear()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('tasteOf', () => {
  it('counts the quiz done once the account has the answers', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ status: 'ok', taste: { answers: {}, profile: {} } }),
    )
    await tasteOf('ann').save(answers)
    expect(vi.mocked(track).mock.calls).toEqual([['quiz_done']])
  })

  it('counts nothing when the answers were not saved', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ status: 'unavailable' }, { status: 503 }),
    )
    await expect(tasteOf('ann').save(answers)).rejects.toThrow()
    fetchMock.mockResolvedValueOnce(
      Response.json({ status: 'ok', taste: null }),
    )
    await expect(tasteOf('ann').save(answers)).rejects.toThrow()
    expect(track).not.toHaveBeenCalled()
  })

  it('counts nothing for reading or removing a profile', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(Response.json({ status: 'ok', taste: null })),
    )
    await tasteOf('ann').get()
    await tasteOf('ann').remove()
    expect(track).not.toHaveBeenCalled()
  })
})
