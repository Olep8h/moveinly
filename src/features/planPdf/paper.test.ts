import { describe, expect, it } from 'vitest'
import { overviewLayout, roomLayout } from './paper'

describe('overviewLayout', () => {
  it('puts a small flat on A4 at 1:50, the way up it needs', () => {
    expect(overviewLayout({ width: 11_000, height: 6000 }, 12)).toMatchObject({
      width: 297,
      height: 210,
      scale: 50,
    })
    expect(overviewLayout({ width: 6000, height: 11_000 }, 12)).toMatchObject({
      width: 210,
      height: 297,
      scale: 50,
    })
  })

  it('stays on A4, which people print at home, at 1:75, before it takes A3', () => {
    expect(overviewLayout({ width: 14_000, height: 9000 }, 12)).toMatchObject({
      width: 297,
      height: 210,
      scale: 75,
    })
    expect(overviewLayout({ width: 17_000, height: 11_000 }, 12)).toMatchObject(
      { width: 420, height: 297, scale: 50 },
    )
  })

  it('halves the scale for a house, and always gives an answer', () => {
    expect(overviewLayout({ width: 24_000, height: 12_000 }, 12).scale).toBe(
      100,
    )
    expect(overviewLayout({ width: 1e6, height: 1e6 }, 12).scale).toBe(1000)
  })
})

describe('roomLayout', () => {
  it('shows a room larger than the overview does', () => {
    expect(roomLayout({ width: 4300, height: 4300 }, 14).scale).toBeLessThan(50)
    expect(roomLayout({ width: 1800, height: 1800 }, 14).scale).toBe(20)
  })

  it('stands the sheet up for a long narrow room', () => {
    expect(roomLayout({ width: 1500, height: 4800 }, 14)).toMatchObject({
      width: 210,
      height: 297,
      scale: 25,
    })
    expect(roomLayout({ width: 4800, height: 1500 }, 14)).toMatchObject({
      width: 297,
      height: 210,
    })
  })
})
