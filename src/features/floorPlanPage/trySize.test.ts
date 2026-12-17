import { describe, expect, it } from 'vitest'
import { trySize } from './trySize'

describe('the first step on the page', () => {
  it('says the box and the rooms of the layout', () => {
    const tried = trySize({ area: '54', layout: '2+kk' })
    expect(tried.say).toBe(
      'Obrys 8,49 × 6,36\u00a0m. Rozdělíte ho na: obývací pokoj s\u00a0kuchyní, ložnice, koupelna, předsíň.',
    )
    expect(tried.next).toBe('/projects/new?start=size&area=54&layout=2-kk')
  })

  it('counts the bedrooms in words', () => {
    expect(trySize({ area: '68,5', layout: '3+1' }).say).toContain(
      'obývací pokoj, kuchyně, dvě ložnice, koupelna, předsíň',
    )
    expect(trySize({ area: '95', layout: '4+kk' }).say).toContain('tři ložnice')
    expect(trySize({ area: '28', layout: '1+kk' }).say).not.toContain('ložnic')
  })

  it('without a layout says only the box', () => {
    expect(trySize({ area: '54', layout: 'other' }).say).toBe(
      'Obrys 8,49 × 6,36\u00a0m. Místnosti pojmenujete sami.',
    )
  })

  it('asks for an area it can use, and still leads on', () => {
    const tried = trySize({ area: '5', layout: '2+kk' })
    expect(tried.say).toBeNull()
    expect(tried.sides).toBeNull()
    expect(tried.next).toBe('/projects/new?start=size&layout=2-kk')
  })
})
