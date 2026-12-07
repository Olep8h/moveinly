import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleSessionEnded } from './sessionEnded'

const removed = vi.hoisted(() => ({
  projects: vi.fn<(ownerId: string) => Promise<string[]>>(),
  pictures: vi.fn<(ownerId: string) => Promise<void>>(),
}))

vi.mock('./accountSync', () => ({
  removeOwnerProjectsOffline: removed.projects,
  resetAccountSync: () => {},
}))
vi.mock('./pushToAccount', () => ({ resetPushSession: () => {} }))
vi.mock('#/features/planFromPicture/forgetKeptPictures', () => ({
  forgetKeptPictures: removed.pictures,
}))

beforeEach(() => {
  removed.projects.mockReset().mockResolvedValue([])
  removed.pictures.mockReset().mockResolvedValue()
})

describe('a session that ended', () => {
  it("takes the account's kept plan pictures out of this browser with its projects", async () => {
    await handleSessionEnded('ann')
    expect(removed.projects).toHaveBeenCalledWith('ann')
    expect(removed.pictures).toHaveBeenCalledWith('ann')
  })
  it('takes the pictures out also when the projects could not be removed', async () => {
    removed.projects.mockRejectedValue(new Error('blocked'))
    await expect(handleSessionEnded('ann')).rejects.toThrow('blocked')
    expect(removed.pictures).toHaveBeenCalledWith('ann')
  })
})
