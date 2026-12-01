import { describe, expect, it } from 'vitest'
import {
  continuePlaceOf,
  hasStyleOf,
  homeContinueStep,
  homeVisitorOf,
  needsProjectCounts,
} from './visitor'

const NO_FLAGS = { dismissed: false, choseFromCatalogue: false }
const NONE = { projectCount: 0, itemCount: 0, productCount: 0 }

describe('homeVisitorOf', () => {
  it('is signed in as soon as the session names someone', () => {
    expect(
      homeVisitorOf({
        isPending: false,
        isSignedIn: true,
        remembersAccount: null,
      }),
    ).toBe('signed-in')
  })

  it('is a guest once the session says nobody', () => {
    expect(
      homeVisitorOf({
        isPending: false,
        isSignedIn: false,
        remembersAccount: true,
      }),
    ).toBe('guest')
  })

  it('takes a browser that remembers no account for a guest while the session is asked', () => {
    expect(
      homeVisitorOf({
        isPending: true,
        isSignedIn: false,
        remembersAccount: false,
      }),
    ).toBe('guest')
  })

  it('waits for the session when this browser remembers an account, or was not read yet', () => {
    expect(
      homeVisitorOf({
        isPending: true,
        isSignedIn: false,
        remembersAccount: true,
      }),
    ).toBe('unknown')
    expect(
      homeVisitorOf({
        isPending: true,
        isSignedIn: false,
        remembersAccount: null,
      }),
    ).toBe('unknown')
  })
})

describe('hasStyleOf', () => {
  it('says whether a style was taken once the profile is read', () => {
    expect(
      hasStyleOf({ isPending: false, isFailed: false, hasProfile: true }),
    ).toBe(true)
    expect(
      hasStyleOf({ isPending: false, isFailed: false, hasProfile: false }),
    ).toBe(false)
  })

  it('does not know while the profile is asked', () => {
    expect(
      hasStyleOf({ isPending: true, isFailed: false, hasProfile: false }),
    ).toBeUndefined()
  })

  it('does not know when the profile could not be read: no quiz for someone who took it', () => {
    expect(
      hasStyleOf({ isPending: false, isFailed: true, hasProfile: false }),
    ).toBeUndefined()
  })
})

describe('needsProjectCounts', () => {
  it('reads the projects only with a style taken and the list not hidden', () => {
    expect(needsProjectCounts(true, NO_FLAGS)).toBe(true)
    expect(needsProjectCounts(false, NO_FLAGS)).toBe(false)
    expect(needsProjectCounts(undefined, NO_FLAGS)).toBe(false)
    expect(needsProjectCounts(true, undefined)).toBe(false)
    expect(needsProjectCounts(true, { ...NO_FLAGS, dismissed: true })).toBe(
      false,
    )
  })
})

describe('homeContinueStep', () => {
  it('is not known while the style or the flags are not', () => {
    expect(homeContinueStep({ flags: NO_FLAGS })).toBeUndefined()
    expect(homeContinueStep({ hasStyle: false })).toBeUndefined()
  })

  it('leads to the quiz without a style, with no project read', () => {
    expect(homeContinueStep({ hasStyle: false, flags: NO_FLAGS })).toBe('style')
  })

  it('offers nothing once the list was hidden', () => {
    expect(
      homeContinueStep({
        hasStyle: false,
        flags: { ...NO_FLAGS, dismissed: true },
      }),
    ).toBeNull()
  })

  it('waits for the projects with a style taken', () => {
    expect(homeContinueStep({ hasStyle: true, flags: NO_FLAGS })).toBe(
      undefined,
    )
  })

  it('leads to the first step not done', () => {
    expect(
      homeContinueStep({ hasStyle: true, flags: NO_FLAGS, counts: NONE }),
    ).toBe('project')
    expect(
      homeContinueStep({
        hasStyle: true,
        flags: NO_FLAGS,
        counts: { projectCount: 2, itemCount: 3, productCount: 0 },
      }),
    ).toBe('product')
    expect(
      homeContinueStep({
        hasStyle: true,
        flags: NO_FLAGS,
        counts: { projectCount: 1, itemCount: 1, productCount: 1 },
      }),
    ).toBe('catalogue')
  })

  it('offers nothing when all five are done', () => {
    expect(
      homeContinueStep({
        hasStyle: true,
        flags: { ...NO_FLAGS, choseFromCatalogue: true },
        counts: { projectCount: 1, itemCount: 1, productCount: 1 },
      }),
    ).toBeNull()
  })
})

describe('continuePlaceOf', () => {
  it('sends each step where it is done', () => {
    expect(continuePlaceOf('style')).toBe('quiz')
    expect(continuePlaceOf('project')).toBe('editor')
    expect(continuePlaceOf('item')).toBe('editor')
    expect(continuePlaceOf('product')).toBe('editor')
    expect(continuePlaceOf('catalogue')).toBe('catalogue')
  })
})
