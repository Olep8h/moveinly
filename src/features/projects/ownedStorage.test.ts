import { describe, expect, it, vi } from 'vitest'
import { ownedStorageOf } from './ownedStorage'
import type { ProjectRepository } from './repository'

const user = { id: 'u1', name: 'Ann', email: 'ann@example.com' }
const repository = {} as ProjectRepository

describe('ownedStorageOf', () => {
  it('waits while it is not known who is signed in', () => {
    const repositoryOf = vi.fn(() => repository)
    expect(
      ownedStorageOf({ isPending: true, user: null }, repositoryOf),
    ).toEqual({ state: 'pending' })
    expect(repositoryOf).not.toHaveBeenCalled()
  })

  it('has no projects for nobody', () => {
    const repositoryOf = vi.fn(() => repository)
    expect(
      ownedStorageOf({ isPending: false, user: null }, repositoryOf),
    ).toEqual({ state: 'signed-out' })
    expect(repositoryOf).not.toHaveBeenCalled()
  })

  it('is unknown, not signed out, when the session could not be asked', () => {
    const repositoryOf = vi.fn(() => repository)
    expect(
      ownedStorageOf(
        { isPending: false, isUnknown: true, user: null },
        repositoryOf,
      ),
    ).toEqual({ state: 'unknown' })
    expect(repositoryOf).not.toHaveBeenCalled()
  })

  it("gives the signed-in account's own projects", () => {
    const repositoryOf = vi.fn(() => repository)
    expect(ownedStorageOf({ isPending: false, user }, repositoryOf)).toEqual({
      state: 'ready',
      user,
      repository,
    })
    expect(repositoryOf).toHaveBeenCalledWith('u1')
  })
})
