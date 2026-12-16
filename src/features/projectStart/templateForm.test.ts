import { describe, expect, it } from 'vitest'
import {
  EMPTY_TEMPLATE,
  layoutChoices,
  readTemplate,
  widthSlider,
} from './templateForm'

describe('the fields of "From the size of your flat"', () => {
  it('need an area; the rest has a usual answer', () => {
    expect(readTemplate(EMPTY_TEMPLATE).errors).toEqual({ area: 'area' })
    const read = readTemplate({ ...EMPTY_TEMPLATE, area: '54' })
    expect(read.errors).toEqual({})
    expect(read.sides).toEqual({ width: 8490, depth: 6360 })
    expect(read.ceilingHeight).toBe(2600)
  })
  it('read metres with a comma or a point', () => {
    const read = readTemplate({
      ...EMPTY_TEMPLATE,
      area: '60',
      width: '10,0',
      ceiling: '2.75',
    })
    expect(read.sides).toEqual({ width: 10_000, depth: 6000 })
    expect(read.ceilingHeight).toBe(2750)
  })
  it('say which one cannot be read, or leaves no flat', () => {
    const read = readTemplate({
      ...EMPTY_TEMPLATE,
      area: '60',
      width: '1',
      ceiling: '9',
    })
    expect(read.errors).toEqual({ width: 'width', ceiling: 'ceiling' })
    // The picture stays: the usual shape.
    expect(read.sides).not.toBeNull()
    expect(
      readTemplate({ ...EMPTY_TEMPLATE, area: '60', width: '31' }),
    ).toMatchObject({ errors: { width: 'width' } })
  })
})

describe('the shape of the box', () => {
  it('goes from a quarter to four times as wide as deep, the width typed held in it', () => {
    const slider = widthSlider(64, 8000)
    expect(slider).toEqual({ min: 4000, max: 16_000, step: 100, value: 8000 })
    expect(widthSlider(64, 30_000).value).toBe(16_000)
  })
  it('never goes under the shortest side of a flat', () => {
    expect(widthSlider(15, 4470).min).toBeGreaterThanOrEqual(2000)
    expect(widthSlider(15, 4470).max).toBeLessThanOrEqual(7500)
  })
})

describe('the layouts offered', () => {
  it('are the Czech ones in Czech, bedrooms in English', () => {
    expect(layoutChoices('cs')).toContain('3+1')
    expect(layoutChoices('en')).toEqual([
      '1+kk',
      '2+kk',
      '3+kk',
      '4+kk',
      '5+kk',
      'other',
    ])
  })
})
