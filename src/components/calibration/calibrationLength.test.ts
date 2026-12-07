import { describe, expect, it } from 'vitest'
import { parseCalibrationLength } from './calibrationLength'

describe('the length a scale is set from', () => {
  it('is read in centimetres', () => {
    expect(parseCalibrationLength('390')).toBe(3900)
    expect(parseCalibrationLength('90,5')).toBe(905)
  })
  it('is from 1 cm to 100 m', () => {
    expect(parseCalibrationLength('0.5')).toBeNull()
    expect(parseCalibrationLength('10001')).toBeNull()
    expect(parseCalibrationLength('abc')).toBeNull()
  })
})
