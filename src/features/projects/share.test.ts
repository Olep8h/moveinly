import { describe, expect, it } from 'vitest'
import { projectLinkOf, shareChoiceOf, shareMethodOf } from './share'

const data = { title: 'Flat', text: 'Sign in', url: 'https://moveinly.app/x' }

describe('shareChoiceOf', () => {
  it('offers the link once the account has the project', () => {
    expect(shareChoiceOf({ ownerId: 'u1', revision: 3 }, 'u1')).toBe('link')
  })

  it('asks to save first while the project is only in this browser', () => {
    expect(shareChoiceOf({ ownerId: 'u1', revision: null }, 'u1')).toBe(
      'save-first',
    )
    expect(shareChoiceOf(undefined, 'u1')).toBe('save-first')
    expect(shareChoiceOf(null, 'u1')).toBe('save-first')
  })

  it('does not count another account’s copy', () => {
    expect(shareChoiceOf({ ownerId: 'u2', revision: 3 }, 'u1')).toBe(
      'save-first',
    )
  })
})

describe('shareMethodOf', () => {
  const share = () => Promise.resolve()
  const writeText = () => Promise.resolve()

  it('uses the share sheet when there is one', () => {
    expect(shareMethodOf({ share }, data)).toBe('share')
    expect(shareMethodOf({ share, canShare: () => true }, data)).toBe('share')
  })

  it('copies the link when the data cannot be shared, or there is no sheet', () => {
    expect(
      shareMethodOf(
        { share, canShare: () => false, clipboard: { writeText } },
        data,
      ),
    ).toBe('clipboard')
    expect(shareMethodOf({ clipboard: { writeText } }, data)).toBe('clipboard')
  })

  it('shows the link when it can be neither shared nor copied', () => {
    expect(shareMethodOf({}, data)).toBe('show')
    expect(shareMethodOf(undefined, data)).toBe('show')
  })
})

describe('projectLinkOf', () => {
  it('is the path on the page’s own origin', () => {
    expect(projectLinkOf('https://moveinly.app', '/cs/projects/abc')).toBe(
      'https://moveinly.app/cs/projects/abc',
    )
    expect(projectLinkOf('http://localhost:3301', '/projects/abc')).toBe(
      'http://localhost:3301/projects/abc',
    )
  })
})
