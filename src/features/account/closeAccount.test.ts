import { describe, expect, it } from 'vitest'
import {
  UnsentProjectsError,
  closeAccount,
  closeFailureOf,
} from './closeAccount'

function steps(overrides: Partial<Parameters<typeof closeAccount>[0]> = {}) {
  const calls: string[] = []
  const record =
    <T>(name: string, value: T) =>
    () => {
      calls.push(name)
      return Promise.resolve(value)
    }
  return {
    calls,
    steps: {
      pull: record('pull', 'done' as const),
      unsent: record('unsent', [] as string[]),
      removeTaste: record('removeTaste', undefined),
      removeEvents: record('removeEvents', undefined),
      removeFeedback: record('removeFeedback', undefined),
      removeAiAccess: record('removeAiAccess', undefined),
      removeSettings: record('removeSettings', undefined),
      purge: record('purge', undefined),
      deleteAccount: record('deleteAccount', null),
      removeProjects: record('removeProjects', undefined),
      removePictures: record('removePictures', undefined),
      ...overrides,
    },
  }
}

describe('closeAccount', () => {
  it('takes everything down, removes the taste profile, the events, the messages and the access request, then the projects, then the account', async () => {
    const { calls, steps: all } = steps()
    await closeAccount(all)
    expect(calls).toEqual([
      'pull',
      'unsent',
      'removeTaste',
      'removeEvents',
      'removeFeedback',
      'removeAiAccess',
      'removeSettings',
      'purge',
      'deleteAccount',
      'removeProjects',
      'removePictures',
    ])
  })

  it('stops before the projects when the settings cannot be removed', async () => {
    const { calls, steps: all } = steps({
      removeSettings: () => Promise.reject(new Error('unavailable')),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual([
      'pull',
      'unsent',
      'removeTaste',
      'removeEvents',
      'removeFeedback',
      'removeAiAccess',
    ])
  })

  it('stops before the settings and the projects when the access request cannot be removed', async () => {
    const { calls, steps: all } = steps({
      removeAiAccess: () => Promise.reject(new Error('unavailable')),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual([
      'pull',
      'unsent',
      'removeTaste',
      'removeEvents',
      'removeFeedback',
    ])
  })

  it('stops before the messages when the events cannot be removed', async () => {
    const { calls, steps: all } = steps({
      removeEvents: () => Promise.reject(new Error('unavailable')),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual(['pull', 'unsent', 'removeTaste'])
  })

  it('stops before the settings and the projects when the messages cannot all be removed', async () => {
    const { calls, steps: all } = steps({
      removeFeedback: () => Promise.reject(new Error('unavailable')),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual(['pull', 'unsent', 'removeTaste', 'removeEvents'])
  })

  it('stops before the projects when the taste profile cannot be removed', async () => {
    const { calls, steps: all } = steps({
      removeTaste: () => Promise.reject(new Error('unavailable')),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual(['pull', 'unsent'])
  })

  it('removes nothing when the projects could not all be taken down', async () => {
    const { calls, steps: all } = steps({
      pull: () => Promise.resolve('failed'),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual([])
  })

  // Pulling says 'done' even when a project is in conflict, has a problem or was never sent:
  // this browser holds its only copy, so nothing is removed anywhere (review of 2026-11-30).
  it('removes nothing when a project of this browser has not reached the account', async () => {
    const { calls, steps: all } = steps({
      unsent: () => {
        calls.push('unsent')
        return Promise.resolve(['p1', 'p2'])
      },
    })
    const closing = closeAccount(all)
    await expect(closing).rejects.toBeInstanceOf(UnsentProjectsError)
    await expect(closing).rejects.toMatchObject({ ids: ['p1', 'p2'] })
    expect(calls).toEqual(['pull', 'unsent'])
  })

  it('keeps the projects of this browser when the account was not deleted', async () => {
    const { calls, steps: all } = steps({
      deleteAccount: () => Promise.resolve('unavailable'),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual([
      'pull',
      'unsent',
      'removeTaste',
      'removeEvents',
      'removeFeedback',
      'removeAiAccess',
      'removeSettings',
      'purge',
    ])
  })
})

describe('closeFailureOf', () => {
  it('names the projects that stopped the closing', () => {
    expect(closeFailureOf(new UnsentProjectsError(['p1']))).toEqual({
      kind: 'unsent',
      ids: ['p1'],
    })
  })

  it('says only that it failed otherwise', () => {
    expect(closeFailureOf(new Error('not deleted'))).toEqual({
      kind: 'failed',
    })
  })
})
