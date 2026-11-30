import { describe, expect, it, vi } from 'vitest'
import { QUIZ_VERSION, ROUND_IDS, photosOfRound } from '#/domain'
import {
  keepPendingTaste,
  savePendingTaste,
  takePendingTaste,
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

describe('a quiz result kept without an account', () => {
  it('is given once', () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    expect(takePendingTaste(storage)).toEqual(ANSWERS)
    expect(takePendingTaste(storage)).toBeNull()
    expect(storage.length).toBe(0)
  })

  it('is dropped when it is of an older quiz', () => {
    const storage = memoryStorage()
    storage.setItem(
      'moveinly:pending-taste',
      JSON.stringify({ quizVersion: QUIZ_VERSION - 1, answers: ANSWERS }),
    )
    expect(takePendingTaste(storage)).toBeNull()
    expect(storage.length).toBe(0)
  })

  it('is dropped when it is not a whole quiz', () => {
    const storage = memoryStorage()
    storage.setItem(
      'moveinly:pending-taste',
      JSON.stringify({ quizVersion: QUIZ_VERSION, answers: { picks: {} } }),
    )
    expect(takePendingTaste(storage)).toBeNull()
  })

  it('never throws where storage is blocked', () => {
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
    expect(takePendingTaste(blocked)).toBeNull()
  })
})

describe('saving a kept result at sign-in', () => {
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

  // The claim is the account page's address (`keep=taste`, put there by the result's own
  // buttons), not a flag of the tab (review of 2026-11-30).
  it('saves it once, at the sign-in the result’s buttons led to', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    const save = vi.fn(() => Promise.resolve(stored))
    expect(await savePendingTaste(storage, true, save)).toEqual(stored)
    expect(save).toHaveBeenCalledWith(ANSWERS)
    expect(await savePendingTaste(storage, true, save)).toBeNull()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('forgets it at a sign-in the buttons did not lead to', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    const save = vi.fn(() => Promise.resolve(stored))
    expect(await savePendingTaste(storage, false, save)).toBeNull()
    // Not there for a sign-in later in the visit either.
    expect(await savePendingTaste(storage, true, save)).toBeNull()
    expect(save).not.toHaveBeenCalled()
  })

  it('does not save a retaken quiz for an earlier claim', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    await savePendingTaste(storage, true, () => Promise.resolve(stored))
    // The next visitor of the tab takes the quiz and signs in from the header.
    keepPendingTaste(storage, ANSWERS)
    const save = vi.fn(() => Promise.resolve(stored))
    expect(await savePendingTaste(storage, false, save)).toBeNull()
    expect(save).not.toHaveBeenCalled()
  })

  it('gives up quietly when saving fails: signing in goes on', async () => {
    const storage = memoryStorage()
    keepPendingTaste(storage, ANSWERS)
    const save = vi.fn(() => Promise.reject(new Error('offline')))
    expect(await savePendingTaste(storage, true, save)).toBeNull()
  })
})
