import { describe, expect, it } from 'vitest'
import { styleFromWords } from './styleWords'

describe('styleFromWords', () => {
  it('reads a style from the name and materials, in Czech and Slovak', () => {
    expect(styleFromWords('Ratanové křeslo Boho', [])).toEqual(['boho'])
    expect(
      styleFromWords('Industriální regál z kovu a dřeva', ['kov']),
    ).toEqual(['industrial'])
    expect(styleFromWords('Skandinávská pohovka', [])).toEqual(['scandinavian'])
    expect(styleFromWords('Škandinávska pohovka', [])).toEqual(['scandinavian'])
    expect(styleFromWords('Retro komoda', [])).toEqual(['mid-century'])
    expect(styleFromWords('Křeslo', ['ratan'])).toEqual(['boho'])
  })

  it('no style words, no style', () => {
    expect(styleFromWords('Šedá pohovka 200 cm', ['látka'])).toEqual([])
  })
})
