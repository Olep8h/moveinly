import { describe, expect, it } from 'vitest'
import { productImageSrc } from './productImage'

describe('productImageSrc', () => {
  it('shows a catalogue shop picture through our Worker', () => {
    const address = 'https://1.bonami.cz/images/products/sofa.jpg?x=1024&y=768'
    expect(productImageSrc(address)).toBe(
      `/api/product-image?u=${encodeURIComponent(address)}`,
    )
  })

  it('shows a Kondela picture from Kondela, which refuses our Worker', () => {
    const address = 'https://obrazky.kondela.sk/Files/1/2/a-2000px.png'
    expect(productImageSrc(address)).toBe(address)
  })

  it('leaves our own paths and nothing alone', () => {
    expect(productImageSrc('/quiz/a-640.webp')).toBe('/quiz/a-640.webp')
    expect(productImageSrc(null)).toBeNull()
    expect(productImageSrc('')).toBeNull()
  })

  it('shows a picture of a shop outside the catalogue from that shop, as it was added', () => {
    expect(productImageSrc('https://www.ikea.com/cz/cs/images/a.jpg')).toBe(
      'https://www.ikea.com/cz/cs/images/a.jpg',
    )
  })

  it('shows nothing that is not an https picture address', () => {
    expect(productImageSrc('http://1.bonami.cz/a.jpg')).toBeNull()
    expect(productImageSrc('http://shop.example/a.jpg')).toBeNull()
    expect(productImageSrc('//1.bonami.cz/a.jpg')).toBeNull()
    expect(productImageSrc('/\\tracker.example/a.jpg')).toBeNull()
    expect(productImageSrc('data:image/png;base64,AAAA')).toBeNull()
    expect(productImageSrc('javascript:alert(1)')).toBeNull()
  })
})
