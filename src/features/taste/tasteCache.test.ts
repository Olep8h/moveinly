import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { TASTE_QUERY_KEY, showSavedTaste } from './tasteCache'
import type { StoredTaste } from '#/server/taste/store'

const SAVED = {
  answers: { quizVersion: 1, picks: {} },
  profile: { quizVersion: 1, styles: {}, palettes: {}, materials: {} },
  updatedAt: 1,
} as unknown as StoredTaste

describe('a saved profile in the page', () => {
  // CI of 2026-12-02: the style page read the profile while a kept result was saved; the read
  // reached the server first ("none yet") and answered last, so the saved style was lost.
  it('is not replaced by a read that was under way before it was saved', async () => {
    const client = new QueryClient()
    let answer: (taste: StoredTaste | null) => void = () => {}
    const reading = client
      .fetchQuery({
        queryKey: TASTE_QUERY_KEY('ann'),
        queryFn: () =>
          new Promise<StoredTaste | null>((resolve) => {
            answer = resolve
          }),
      })
      .catch(() => null)

    await showSavedTaste(client, 'ann', SAVED)
    answer(null)
    await reading

    expect(client.getQueryData(TASTE_QUERY_KEY('ann'))).toEqual(SAVED)
    expect(client.getQueryState(TASTE_QUERY_KEY('ann'))?.status).toBe('success')
  })

  it('is shown when nothing was being read', async () => {
    const client = new QueryClient()
    await showSavedTaste(client, 'ann', SAVED)
    expect(client.getQueryData(TASTE_QUERY_KEY('ann'))).toEqual(SAVED)
  })
})
