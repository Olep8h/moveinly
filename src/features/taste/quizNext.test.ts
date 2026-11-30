import { describe, expect, it } from 'vitest'
import { quizNext } from './quizNext'

describe('quizNext', () => {
  it('goes back to a path of this app', () => {
    expect(quizNext({ next: '/catalog?kind=sofa' })).toBe('/catalog?kind=sofa')
  })

  it('goes to the projects for anything that could lead elsewhere', () => {
    expect(quizNext({ next: 'https://evil.test' })).toBe('/projects')
    expect(quizNext({ next: '//evil.test' })).toBe('/projects')
    expect(quizNext({ next: 42 })).toBe('/projects')
  })

  it('goes to the projects without a next', () => {
    expect(quizNext({})).toBe('/projects')
  })
})
