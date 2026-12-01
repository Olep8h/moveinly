import { describe, expect, it } from 'vitest'
import { quizNext, quizReturn } from './quizNext'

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

describe('quizReturn', () => {
  it('comes back to the quiz', () => {
    expect(quizReturn(null)).toBe('/style')
  })

  it('comes back to the quiz with where it goes on to', () => {
    expect(quizReturn('/catalog?kind=sofa')).toBe(
      '/style?next=%2Fcatalog%3Fkind%3Dsofa',
    )
  })
})
