import { describe, expect, it } from 'vitest'
import { feedbackSchema } from '#/server/feedback/schema'
import { sentContext } from './sentContext'

const INPUT = {
  path: '/catalog',
  locale: 'en' as const,
  width: 1440,
  height: 900,
  dpr: 2,
  build: { commit: '2cc1743', time: new Date('2026-12-03T09:00:00Z') },
}

describe('sentContext', () => {
  it('gives the rows of "What will be sent with it"', () => {
    expect(sentContext(INPUT).rows).toEqual([
      { id: 'page', text: '/catalog' },
      { id: 'language', text: 'English' },
      { id: 'screen', size: '1440 × 900', scale: '2' },
      { id: 'version', commit: '2cc1743', date: 'Dec 3, 2026' },
    ])
  })

  it('names the language and writes numbers and dates as the page’s language does', () => {
    const { rows } = sentContext({ ...INPUT, locale: 'cs', dpr: 1.5 })
    expect(rows).toContainEqual({ id: 'language', text: 'čeština' })
    expect(rows).toContainEqual({
      id: 'screen',
      size: '1440 × 900',
      scale: '1,5',
    })
    expect(rows).toContainEqual({
      id: 'version',
      commit: '2cc1743',
      date: '3. 12. 2026',
    })
  })

  it('gives the fields the server takes, the same as the rows', () => {
    const { data } = sentContext(INPUT)
    expect(data).toEqual({
      page: '/catalog',
      locale: 'en',
      width: 1440,
      height: 900,
      dpr: 2,
      build: '2cc1743',
    })
    const parsed = feedbackSchema.safeParse({
      ...data,
      topic: 'bug',
      message: 'It broke',
    })
    expect(parsed.success).toBe(true)
  })

  it('keeps what the server would refuse out of the fields', () => {
    const { data, rows } = sentContext({
      ...INPUT,
      path: `/projects/${'x'.repeat(600)}`,
      width: 1439.6,
      height: -1,
      dpr: 0,
      build: { commit: '', time: null },
    })
    expect(data.page).toHaveLength(500)
    expect(data.width).toBe(1440)
    expect(data.height).toBe(0)
    expect(data.dpr).toBe(1)
    expect(data.build).toBe('dev')
    expect(rows).toContainEqual({ id: 'version', commit: 'dev', date: null })
  })
})
