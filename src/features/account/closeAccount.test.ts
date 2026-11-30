import { describe, expect, it } from 'vitest'
import { closeAccount } from './closeAccount'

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
      removeTaste: record('removeTaste', undefined),
      removeSettings: record('removeSettings', undefined),
      purge: record('purge', undefined),
      deleteAccount: record('deleteAccount', null),
      removeProjects: record('removeProjects', undefined),
      ...overrides,
    },
  }
}

describe('closeAccount', () => {
  it('takes everything down, removes the taste profile, then the projects, then the account', async () => {
    const { calls, steps: all } = steps()
    await closeAccount(all)
    expect(calls).toEqual([
      'pull',
      'removeTaste',
      'removeSettings',
      'purge',
      'deleteAccount',
      'removeProjects',
    ])
  })

  it('stops before the projects when the settings cannot be removed', async () => {
    const { calls, steps: all } = steps({
      removeSettings: () => Promise.reject(new Error('unavailable')),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual(['pull', 'removeTaste'])
  })

  it('stops before the projects when the taste profile cannot be removed', async () => {
    const { calls, steps: all } = steps({
      removeTaste: () => Promise.reject(new Error('unavailable')),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual(['pull'])
  })

  it('removes nothing when the projects could not all be taken down', async () => {
    const { calls, steps: all } = steps({
      pull: () => Promise.resolve('failed'),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual([])
  })

  it('keeps the projects of this browser when the account was not deleted', async () => {
    const { calls, steps: all } = steps({
      deleteAccount: () => Promise.resolve('unavailable'),
    })
    await expect(closeAccount(all)).rejects.toThrow()
    expect(calls).toEqual(['pull', 'removeTaste', 'removeSettings', 'purge'])
  })
})
