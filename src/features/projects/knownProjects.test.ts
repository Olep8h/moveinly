import { describe, expect, it } from 'vitest'
import {
  AccountUnreachableError,
  knownProjects,
  projectToOpen,
} from './knownProjects'

type Project = { id: string; name: string }

/** A browser database whose list changes once the account's projects are brought in. */
function browserWith(before: Project[], after: Project[] = before) {
  let isPulled = false
  return {
    list: () => Promise.resolve(isPulled ? after : before),
    get: (id: string) =>
      Promise.resolve(
        (isPulled ? after : before).find((project) => project.id === id) ??
          null,
      ),
    pulled: () => {
      isPulled = true
    },
  }
}

const FLAT = { id: 'flat', name: 'Flat' }

describe('knownProjects', () => {
  it("gives the browser's copies at once when it has some: they are real data", async () => {
    const browser = browserWith([FLAT])
    let asked = false
    const list = await knownProjects(browser, () => {
      asked = true
      return Promise.resolve(false)
    })
    expect(list).toEqual([FLAT])
    expect(asked).toBe(false)
  })

  it("waits for the account's projects when the browser has none", async () => {
    const browser = browserWith([], [FLAT])
    const list = await knownProjects(browser, () => {
      browser.pulled()
      return Promise.resolve(true)
    })
    expect(list).toEqual([FLAT])
  })

  it('is empty only when the account is known to have none', async () => {
    const browser = browserWith([])
    expect(await knownProjects(browser, () => Promise.resolve(true))).toEqual(
      [],
    )
  })

  it('rejects, never says "empty", when the account could not be asked', async () => {
    const browser = browserWith([])
    await expect(
      knownProjects(browser, () => Promise.resolve(false)),
    ).rejects.toBeInstanceOf(AccountUnreachableError)
  })
})

describe('projectToOpen', () => {
  const never = () => new Promise<void>(() => {})

  it('opens the copy here once the pull is done', async () => {
    const browser = browserWith([FLAT])
    expect(
      await projectToOpen('flat', {
        get: browser.get,
        pull: () => Promise.resolve('done'),
        wait: never,
      }),
    ).toEqual(FLAT)
  })

  it('opens the copy here when the pull is slow, without waiting for it', async () => {
    const browser = browserWith([FLAT])
    expect(
      await projectToOpen('flat', {
        get: browser.get,
        pull: () => new Promise(() => {}),
        wait: () => Promise.resolve(),
      }),
    ).toEqual(FLAT)
  })

  it('waits for a slow pull before it says "not found"', async () => {
    const browser = browserWith([], [FLAT])
    let finish: (outcome: 'done') => void = () => {}
    const opening = projectToOpen('flat', {
      get: browser.get,
      pull: () =>
        new Promise((resolve) => {
          finish = resolve
        }),
      wait: () => Promise.resolve(),
    })
    // Past the wait, still no answer from the pull.
    await new Promise((resolve) => setTimeout(resolve, 0))
    browser.pulled()
    finish('done')
    expect(await opening).toEqual(FLAT)
  })

  it('is not found only when the account was asked and has no such project', async () => {
    const browser = browserWith([])
    expect(
      await projectToOpen('flat', {
        get: browser.get,
        pull: () => Promise.resolve('not-sent'),
        wait: never,
      }),
    ).toBeNull()
  })

  it('rejects, never says "not found", when the account could not be asked', async () => {
    const browser = browserWith([])
    await expect(
      projectToOpen('flat', {
        get: browser.get,
        pull: () => Promise.resolve('offline'),
        wait: never,
      }),
    ).rejects.toBeInstanceOf(AccountUnreachableError)
  })
})
