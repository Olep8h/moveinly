import { describe, expect, it } from 'vitest'
import { safeNextPath } from '#/features/account/nextPath'
import { pictureSearchOf } from '#/features/planFromPicture/pictureSearch'
import { EMPTY_TEMPLATE } from './templateForm'
import { filledFields, templatePath, templateSearchOf } from './templateSearch'

describe("the flat's size in an address", () => {
  it('reads an area and a layout, and drops what is neither', () => {
    expect(templateSearchOf({ area: 54, layout: '2-kk' })).toEqual({
      area: 54,
      layout: '2-kk',
    })
    expect(templateSearchOf({ area: '68,5', layout: '3-1' })).toEqual({
      area: 68.5,
      layout: '3-1',
    })
    for (const area of [14, 301, 'x', '<b>', null, Number.NaN, [54]])
      expect(templateSearchOf({ area })).toEqual({})
    for (const layout of ['2+kk', '9-9', 'other', 3, {}])
      expect(templateSearchOf({ layout })).toEqual({})
  })

  it('goes whole through the account page to the form', () => {
    for (const [area, layout] of [
      ['54', '2+kk'],
      ['68,5', '3+1'],
    ] as const) {
      const path = templatePath({ area, layout })
      // As the account page gets it, and as the router reads the page's own address.
      const next = safeNextPath(
        new URLSearchParams(new URLSearchParams({ next: path })).get('next'),
      )
      const search = new URL(next ?? '', 'https://moveinly.app').searchParams
      expect(
        filledFields(pictureSearchOf(Object.fromEntries(search)), 'cs'),
      ).toEqual({ area, layout })
    }
  })

  it('leaves out an area that is none, and a layout one does not know', () => {
    expect(templatePath({ area: 'abc', layout: 'other' })).toBe(
      '/projects/new?start=size',
    )
    expect(templatePath({ area: '', layout: '1+kk' })).toBe(
      '/projects/new?start=size&layout=1-kk',
    )
  })

  it("fills the form in the language's own number and only with a layout it offers", () => {
    expect(filledFields({ area: 68.5, layout: '3-1' }, 'en')).toEqual({
      area: '68.5',
    })
    expect({ ...EMPTY_TEMPLATE, ...filledFields({}, 'cs') }).toEqual(
      EMPTY_TEMPLATE,
    )
  })
})

describe('the guided page', () => {
  it('takes the size only with the form of the size', () => {
    expect(
      pictureSearchOf({ start: 'size', area: 54, layout: '2-kk' }),
    ).toEqual({ start: 'size', area: 54, layout: '2-kk' })
    expect(pictureSearchOf({ area: 54, layout: '2-kk' })).toEqual({})
    expect(pictureSearchOf({ start: 'size', area: 54, draft: 'd1' })).toEqual({
      draft: 'd1',
    })
  })
})
