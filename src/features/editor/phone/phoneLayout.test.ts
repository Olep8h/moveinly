import { describe, expect, it } from 'vitest'
import { PHONE_LAYOUT_QUERY, isPhoneLayout } from './phoneLayout'

describe('isPhoneLayout', () => {
  it('is a phone under 768 px wide, with a finger or a mouse', () => {
    expect(isPhoneLayout({ width: 360, height: 740, coarse: true })).toBe(true)
    expect(isPhoneLayout({ width: 767, height: 900, coarse: false })).toBe(true)
  })

  it('is not a phone from 768 px on a tall screen', () => {
    expect(isPhoneLayout({ width: 768, height: 1024, coarse: true })).toBe(
      false,
    )
    expect(isPhoneLayout({ width: 1280, height: 800, coarse: false })).toBe(
      false,
    )
  })

  it('keeps a phone held sideways a phone: low and touch', () => {
    expect(isPhoneLayout({ width: 844, height: 390, coarse: true })).toBe(true)
    expect(isPhoneLayout({ width: 932, height: 430, coarse: true })).toBe(true)
  })

  it('does not take a low desktop window for a phone', () => {
    expect(isPhoneLayout({ width: 1200, height: 450, coarse: false })).toBe(
      false,
    )
  })

  it('a tablet in landscape is not a phone', () => {
    expect(isPhoneLayout({ width: 1024, height: 768, coarse: true })).toBe(
      false,
    )
  })

  it('says the same as a media query', () => {
    expect(PHONE_LAYOUT_QUERY).toBe(
      '(max-width: 767.98px), (max-height: 499.98px) and (pointer: coarse)',
    )
  })
})
