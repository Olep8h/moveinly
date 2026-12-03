import { describe, expect, it } from 'vitest'
import { createEmptyPlan } from '#/domain'
import {
  flagsToShow,
  gettingStartedCounts,
  gettingStartedCountsWithOpen,
  gettingStartedPhase,
  gettingStartedTicks,
  isGettingStartedShown,
  mergeFlags,
  nextGettingStartedStep,
} from './gettingStarted'
import type { StoredProject } from './repository'

const NOTHING = {
  hasStyle: false,
  projectCount: 0,
  itemCount: 0,
  productCount: 0,
  choseFromCatalogue: false,
}

describe('gettingStartedTicks', () => {
  it('ticks nothing for a new account', () => {
    expect(gettingStartedTicks(NOTHING)).toEqual({
      style: false,
      project: false,
      item: false,
      product: false,
      catalogue: false,
      done: 0,
    })
  })

  it('ticks each step by what was really done', () => {
    expect(gettingStartedTicks({ ...NOTHING, hasStyle: true }).style).toBe(true)
    expect(gettingStartedTicks({ ...NOTHING, projectCount: 2 }).project).toBe(
      true,
    )
    expect(gettingStartedTicks({ ...NOTHING, itemCount: 1 }).item).toBe(true)
    expect(gettingStartedTicks({ ...NOTHING, productCount: 1 }).product).toBe(
      true,
    )
    expect(
      gettingStartedTicks({ ...NOTHING, choseFromCatalogue: true }).catalogue,
    ).toBe(true)
  })

  it('counts the steps done, in any order', () => {
    expect(
      gettingStartedTicks({
        ...NOTHING,
        projectCount: 1,
        choseFromCatalogue: true,
      }).done,
    ).toBe(2)
    expect(
      gettingStartedTicks({
        hasStyle: true,
        projectCount: 1,
        itemCount: 3,
        productCount: 1,
        choseFromCatalogue: true,
      }).done,
    ).toBe(5)
  })
})

describe('nextGettingStartedStep', () => {
  it('is the first step not done yet, or none', () => {
    expect(nextGettingStartedStep(gettingStartedTicks(NOTHING))).toBe('style')
    expect(
      nextGettingStartedStep(
        gettingStartedTicks({ ...NOTHING, hasStyle: true, itemCount: 1 }),
      ),
    ).toBe('project')
    expect(
      nextGettingStartedStep(
        gettingStartedTicks({
          ...NOTHING,
          hasStyle: true,
          projectCount: 1,
          itemCount: 1,
          productCount: 1,
        }),
      ),
    ).toBe('catalogue')
    expect(
      nextGettingStartedStep(
        gettingStartedTicks({
          hasStyle: true,
          projectCount: 1,
          itemCount: 1,
          productCount: 1,
          choseFromCatalogue: true,
        }),
      ),
    ).toBeNull()
  })
})

describe('isGettingStartedShown', () => {
  it('is hidden once dismissed or when all five are done', () => {
    const some = gettingStartedTicks({ ...NOTHING, projectCount: 1 })
    const all = gettingStartedTicks({
      hasStyle: true,
      projectCount: 1,
      itemCount: 1,
      productCount: 1,
      choseFromCatalogue: true,
    })
    expect(isGettingStartedShown(some, false)).toBe(true)
    expect(isGettingStartedShown(some, true)).toBe(false)
    expect(isGettingStartedShown(all, false)).toBe(false)
  })
})

describe('gettingStartedCounts', () => {
  const project = (id: string, plan: StoredProject['plan']): StoredProject => ({
    id,
    name: id,
    createdAt: 0,
    updatedAt: 0,
    plan,
    problem: plan ? null : 'damaged',
  })

  it('adds up the items and products of every plan, and skips one that cannot be read', () => {
    const empty = createEmptyPlan()
    const furnished = {
      ...empty,
      items: [{}, {}] as unknown as typeof empty.items,
      products: [{}] as unknown as typeof empty.products,
    }
    expect(
      gettingStartedCounts([
        project('a', empty),
        project('b', furnished),
        project('c', null),
      ]),
    ).toEqual({ projectCount: 3, itemCount: 2, productCount: 1 })
    expect(gettingStartedCounts([])).toEqual({
      projectCount: 0,
      itemCount: 0,
      productCount: 0,
    })
  })
})

describe('gettingStartedCountsWithOpen', () => {
  const project = (
    id: string,
    items: number,
    products: number,
  ): StoredProject => {
    const empty = createEmptyPlan()
    return {
      id,
      name: id,
      createdAt: 0,
      updatedAt: 0,
      plan: {
        ...empty,
        items: Array.from<(typeof empty.items)[number]>({ length: items }),
        products: Array.from<(typeof empty.products)[number]>({
          length: products,
        }),
      },
      problem: null,
    }
  }

  it('counts the open project as the editor has it now, in place of what is stored', () => {
    expect(
      gettingStartedCountsWithOpen([project('a', 0, 0), project('b', 2, 1)], {
        id: 'a',
        itemCount: 3,
        productCount: 1,
      }),
    ).toEqual({ projectCount: 2, itemCount: 5, productCount: 2 })
    // The last item of the open plan was deleted: the stored one no longer counts.
    expect(
      gettingStartedCountsWithOpen([project('a', 4, 2)], {
        id: 'a',
        itemCount: 0,
        productCount: 0,
      }),
    ).toEqual({ projectCount: 1, itemCount: 0, productCount: 0 })
  })

  it('counts the open project even when the list was read before it was stored', () => {
    expect(
      gettingStartedCountsWithOpen([project('b', 1, 0)], {
        id: 'a',
        itemCount: 1,
        productCount: 0,
      }),
    ).toEqual({ projectCount: 2, itemCount: 2, productCount: 0 })
    expect(
      gettingStartedCountsWithOpen([], {
        id: 'a',
        itemCount: 0,
        productCount: 0,
      }),
    ).toEqual({ projectCount: 1, itemCount: 0, productCount: 0 })
  })
})

describe('flagsToShow', () => {
  const NONE = { dismissed: false, choseFromCatalogue: false }
  const HIDDEN = { dismissed: true, choseFromCatalogue: false }
  const CHOSE = { dismissed: false, choseFromCatalogue: true }

  it('takes what the account says when it could be read', () => {
    expect(flagsToShow({ status: 'ok', flags: CHOSE }, HIDDEN)).toEqual(CHOSE)
    expect(flagsToShow({ status: 'ok', flags: NONE }, null)).toEqual(NONE)
  })

  it('keeps the last known flags while the account cannot be read', () => {
    // A hidden list stays hidden offline, and a done catalogue step stays done.
    expect(flagsToShow({ status: 'failed' }, HIDDEN)).toEqual(HIDDEN)
    expect(flagsToShow({ status: 'failed' }, CHOSE)).toEqual(CHOSE)
  })

  it('knows nothing when the read failed and nothing was kept: as a new account', () => {
    expect(flagsToShow({ status: 'failed' }, null)).toEqual(NONE)
  })
})

describe('mergeFlags', () => {
  it('never turns a flag on in this page back off by an answer of the account', () => {
    // A read sent before the hide reached the account answers that nothing is hidden.
    expect(
      mergeFlags(
        { dismissed: true, choseFromCatalogue: false },
        { dismissed: false, choseFromCatalogue: false },
      ),
    ).toEqual({ dismissed: true, choseFromCatalogue: false })
    expect(
      mergeFlags(
        { dismissed: true, choseFromCatalogue: true },
        { dismissed: false, choseFromCatalogue: false },
      ),
    ).toEqual({ dismissed: true, choseFromCatalogue: true })
  })

  it('takes what the account turned on', () => {
    expect(
      mergeFlags(
        { dismissed: true, choseFromCatalogue: false },
        { dismissed: false, choseFromCatalogue: true },
      ),
    ).toEqual({ dismissed: true, choseFromCatalogue: true })
  })

  it('is the answer when nothing is known in this page', () => {
    const answer = { dismissed: false, choseFromCatalogue: true }
    expect(mergeFlags(undefined, answer)).toEqual(answer)
  })
})

describe('gettingStartedPhase', () => {
  const base = {
    isKnown: false,
    isWanted: false,
    isTasteUnreadable: false,
    isDismissedSoFar: false,
  }

  it('holds the place with a skeleton while the list is worked out', () => {
    expect(gettingStartedPhase(base)).toBe('loading')
  })

  it('shows no skeleton for a list the last known flags say is hidden', () => {
    expect(gettingStartedPhase({ ...base, isDismissedSoFar: true })).toBe(
      'hidden',
    )
  })

  it('shows the list once known and wanted, else nothing', () => {
    expect(
      gettingStartedPhase({ ...base, isKnown: true, isWanted: true }),
    ).toBe('shown')
    expect(gettingStartedPhase({ ...base, isKnown: true })).toBe('hidden')
  })

  it('waits hidden, not as a skeleton for good, while the taste profile cannot be read', () => {
    expect(gettingStartedPhase({ ...base, isTasteUnreadable: true })).toBe(
      'hidden',
    )
  })
})
