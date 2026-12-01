import { describe, expect, it, vi } from 'vitest'
import { QUIZ_VERSION, ROUND_IDS, photosOfRound } from '#/domain'
import {
  PENDING_TASTE_SAVE_TIMEOUT_MS,
  isPendingTasteWaiting,
  keepPendingTaste,
  retryPendingTaste,
  savePendingTaste,
} from './pendingTaste'
import type { TasteAnswers } from '#/domain'
import type { StoredTaste } from '#/server/taste/store'

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  }
}

const ANSWERS: TasteAnswers = {
  quizVersion: 1,
  picks: Object.fromEntries(
    ROUND_IDS.map((round) => [round, [photosOfRound(round)[0].id]]),
  ) as TasteAnswers['picks'],
}

const stored: StoredTaste = {
  answers: ANSWERS,
  profile: {
    quizVersion: 1,
    styles: {
      scandinavian: 1,
      japandi: 0,
      minimal: 0,
      'mid-century': 0,
      industrial: 0,
      boho: 0,
      classic: 0,
      rustic: 0,
    },
    palettes: { light: 1, neutral: 0, warm: 0, dark: 0, colourful: 0 },
    materials: {},
  },
  updatedAt: 1,
}

const saving = () => vi.fn((_answers: TasteAnswers) => Promise.resolve(stored))
const failing = () =>
  vi.fn((_answers: TasteAnswers) => Promise.reject(new Error('offline')))

// The claim is the account page's address (`keep=taste`, set by the result's own buttons), not
// a flag of the tab: a later sign-in by someone else never inherits it (review of 2026-11-30).
describe('saving a kept result at a sign-in', () => {
  it('saves it once, at the sign-in the result’s buttons led to', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    const save = saving()
    expect(await savePendingTaste(storage, 'ann', true, save)).toEqual({
      kind: 'saved',
      taste: stored,
    })
    expect(save.mock.calls[0]?.[0]).toEqual(ANSWERS)
    expect(await savePendingTaste(storage, 'ann', true, save)).toEqual({
      kind: 'none',
    })
    expect(save).toHaveBeenCalledTimes(1)
    expect(storage.length).toBe(0)
  })

  it('forgets it at a sign-in the buttons did not lead to', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    const save = saving()
    expect(await savePendingTaste(storage, 'bob', false, save)).toEqual({
      kind: 'none',
    })
    expect(save).not.toHaveBeenCalled()
    // Not there for a sign-in later in the visit either, claimed or not.
    expect(await savePendingTaste(storage, 'bob', true, save)).toEqual({
      kind: 'none',
    })
    expect(save).not.toHaveBeenCalled()
  })

  it('drops one of an older quiz', async () => {
    const storage = memoryStorage()
    storage.setItem(
      'moveinly:pending-taste',
      JSON.stringify({ quizVersion: QUIZ_VERSION - 1, answers: ANSWERS }),
    )
    const save = saving()
    expect(await savePendingTaste(storage, 'ann', true, save)).toEqual({
      kind: 'none',
    })
    expect(save).not.toHaveBeenCalled()
    expect(storage.length).toBe(0)
  })

  it('drops one that is not a whole quiz', async () => {
    const storage = memoryStorage()
    storage.setItem(
      'moveinly:pending-taste',
      JSON.stringify({ quizVersion: QUIZ_VERSION, answers: { picks: {} } }),
    )
    const save = saving()
    expect(await savePendingTaste(storage, 'ann', true, save)).toEqual({
      kind: 'none',
    })
    expect(save).not.toHaveBeenCalled()
  })

  it('does not save a retaken quiz for an earlier claim', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    await savePendingTaste(storage, 'ann', true, saving())
    // Ann signs out; the next visitor of the tab takes the quiz and signs in from the header.
    keepPendingTaste(storage, ANSWERS)
    const save = saving()
    await savePendingTaste(storage, 'bob', false, save)
    expect(save).not.toHaveBeenCalled()
  })

  it('never throws where storage is blocked', async () => {
    const blocked: Storage = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(() => keepPendingTaste(blocked, ANSWERS)).not.toThrow()
    expect(await savePendingTaste(blocked, 'ann', true, saving())).toEqual({
      kind: 'none',
    })
    expect(isPendingTasteWaiting(blocked, 'ann')).toBe(false)
  })
})

// Review of 2026-11-30: a failed save used to drop the result silently.
describe('a kept result whose save failed', () => {
  it('stays, for the account it was claimed for, and says it is waiting', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    expect(await savePendingTaste(storage, 'ann', true, failing())).toEqual({
      kind: 'failed',
    })
    expect(storage.getItem('moveinly:pending-taste')).not.toBeNull()
    expect(isPendingTasteWaiting(storage, 'ann')).toBe(true)
    expect(isPendingTasteWaiting(storage, 'bob')).toBe(false)
  })

  it('is saved by the next session check of that account, without a claim', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    await savePendingTaste(storage, 'ann', true, failing())
    const save = saving()
    expect(await retryPendingTaste(storage, 'ann', save)).toEqual({
      kind: 'saved',
      taste: stored,
    })
    expect(save.mock.calls[0]?.[0]).toEqual(ANSWERS)
    expect(isPendingTasteWaiting(storage, 'ann')).toBe(false)
    expect(storage.length).toBe(0)
  })

  it('keeps waiting while saving still fails', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    await savePendingTaste(storage, 'ann', true, failing())
    expect(await retryPendingTaste(storage, 'ann', failing())).toEqual({
      kind: 'failed',
    })
    expect(isPendingTasteWaiting(storage, 'ann')).toBe(true)
  })

  it('is never saved under another account', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    await savePendingTaste(storage, 'ann', true, failing())
    const save = saving()
    expect(await savePendingTaste(storage, 'bob', true, save)).toEqual({
      kind: 'none',
    })
    expect(await retryPendingTaste(storage, 'ann', save)).toEqual({
      kind: 'none',
    })
    expect(save).not.toHaveBeenCalled()
  })

  // Review of 2026-12-01: a save that never answered held the account page forever.
  it('is counted as failed when the save does not answer in time', async () => {
    vi.useFakeTimers()
    try {
      const storage = memoryStorage()
      keepPendingTaste(storage, ANSWERS)
      const silent = vi.fn(
        (_answers: TasteAnswers) => new Promise<StoredTaste>(() => {}),
      )
      const outcome = savePendingTaste(storage, 'ann', true, silent)
      await vi.advanceTimersByTimeAsync(PENDING_TASTE_SAVE_TIMEOUT_MS)
      expect(await outcome).toEqual({ kind: 'failed' })
      expect(isPendingTasteWaiting(storage, 'ann')).toBe(true)

      const retry = retryPendingTaste(storage, 'ann', silent)
      await vi.advanceTimersByTimeAsync(PENDING_TASTE_SAVE_TIMEOUT_MS)
      expect(await retry).toEqual({ kind: 'failed' })
      expect(isPendingTasteWaiting(storage, 'ann')).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  // Review of 2026-12-01: another account signed in on the page meanwhile.
  it('is left as it was when the save is called off', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    const before = storage.getItem('moveinly:pending-taste')
    let seen: AbortSignal | undefined
    const silent = vi.fn((_answers: TasteAnswers, signal?: AbortSignal) => {
      seen = signal
      return new Promise<StoredTaste>(() => {})
    })
    const controller = new AbortController()
    const outcome = savePendingTaste(
      storage,
      'ann',
      true,
      silent,
      controller.signal,
    )
    controller.abort()
    expect(await outcome).toEqual({ kind: 'aborted' })
    expect(seen?.aborted).toBe(true)
    // Not written back as Ann's.
    expect(storage.getItem('moveinly:pending-taste')).toBe(before)
    expect(isPendingTasteWaiting(storage, 'ann')).toBe(false)
  })

  it('calls the request off when it does not answer in time', async () => {
    vi.useFakeTimers()
    try {
      const storage = memoryStorage()
      keepPendingTaste(storage, ANSWERS)
      let seen: AbortSignal | undefined
      const outcome = savePendingTaste(
        storage,
        'ann',
        true,
        (_answers, signal) => {
          seen = signal
          return new Promise<StoredTaste>(() => {})
        },
      )
      await vi.advanceTimersByTimeAsync(PENDING_TASTE_SAVE_TIMEOUT_MS)
      expect(await outcome).toEqual({ kind: 'failed' })
      expect(seen?.aborted).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a retry leaves a result nobody claimed yet alone', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    const save = saving()
    expect(await retryPendingTaste(storage, 'ann', save)).toEqual({
      kind: 'none',
    })
    expect(save).not.toHaveBeenCalled()
    expect(storage.getItem('moveinly:pending-taste')).not.toBeNull()
  })
})
