import { describe, expect, it } from 'vitest'
import { undecodedImages } from './pdfImages'

describe('undecodedImages', () => {
  it('names the pictures pdf.js holds without data, of the page and of the document', () => {
    const page: Array<[string, unknown]> = [
      ['img_p0_1', null],
      ['img_p0_2', { width: 10, height: 10 }],
    ]
    const document: Array<[string, unknown]> = [
      ['g_d0_img_p0_3', null],
      ['g_d0_f1', { name: 'font' }],
    ]
    expect(undecodedImages(page, document)).toEqual([
      'img_p0_1',
      'g_d0_img_p0_3',
    ])
  })

  it('is empty when every picture was drawn, or there are none', () => {
    expect(undecodedImages([['img_p0_1', { width: 1 }]])).toEqual([])
    expect(undecodedImages([], [])).toEqual([])
  })

  it('leaves out objects that are not pictures, even without data', () => {
    expect(
      undecodedImages([
        ['pattern_p0_1', null],
        ['g_d0_f2', null],
        ['annot_p0_1', undefined],
      ]),
    ).toEqual([])
  })
})
