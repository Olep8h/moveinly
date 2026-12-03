import { describe, expect, it } from 'vitest'
import { productImageSrc } from './productImage'

describe('productImageSrc', () => {
  it('shows a shop picture through our Worker', () => {
    const address = 'https://1.bonami.cz/images/products/sofa.jpg?x=1024&y=768'
    expect(productImageSrc(address)).toBe(
      `/api/product-image?u=${encodeURIComponent(address)}`,
    )
  })

  it('leaves our own paths and nothing alone', () => {
    expect(productImageSrc('/quiz/a-640.webp')).toBe('/quiz/a-640.webp')
    expect(productImageSrc(null)).toBeNull()
    expect(productImageSrc('')).toBeNull()
  })

  it('shows no picture of another host, so the browser never asks it', () => {
    expect(
      productImageSrc('https://www.ikea.com/cz/cs/images/a.jpg'),
    ).toBeNull()
    expect(productImageSrc('http://1.bonami.cz/a.jpg')).toBeNull()
    expect(productImageSrc('//1.bonami.cz/a.jpg')).toBeNull()
    expect(productImageSrc('/\\tracker.example/a.jpg')).toBeNull()
    expect(productImageSrc('data:image/png;base64,AAAA')).toBeNull()
  })
})
