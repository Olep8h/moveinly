import { describe, expect, it } from 'vitest'
import { imageKey } from '#/server/images/api'
import { archivePath, imageKeyOf, isCopied } from './imageFiles'

const ID = '0f8e2c1a-1b2c-4d5e-8f90-1234567890ab'

describe('plan image files', () => {
  it('leaves the feedback screenshots out', () => {
    expect(isCopied(`user-1/${ID}`)).toBe(true)
    expect(isCopied(`feedback/${ID}`)).toBe(false)
  })

  it('keeps a key as its path when it is safe', () => {
    expect(archivePath(`user-1/${ID}`)).toBe(`user-1/${ID}`)
    expect(archivePath(`a%2Fb/${ID}`)).toBe(`a%2Fb/${ID}`)
  })

  it('refuses a key that could leave the folder', () => {
    expect(archivePath(`../${ID}`)).toBeNull()
    expect(archivePath(`user-1/..`)).toBeNull()
    expect(archivePath(`/${ID}`)).toBeNull()
    expect(archivePath(`a/b/${ID}`)).toBeNull()
    expect(archivePath(ID)).toBeNull()
    expect(archivePath(`user 1/${ID}`)).toBeNull()
  })

  it('names an image as the app does', () => {
    for (const owner of ['user-1', 'a/b c', 'Ünï']) {
      expect(imageKeyOf(owner, ID.toUpperCase())).toBe(
        imageKey(owner, ID.toUpperCase()),
      )
    }
  })
})
