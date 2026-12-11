import { describe, expect, it } from 'vitest'
import { roomOfLine, warningLine, warningText } from './warningLines'

describe('the line of a warning', () => {
  it('names the codes that need no details', () => {
    for (const code of [
      'other-levels',
      'sketch',
      'curved-walls',
      'cut-off',
      'no-scale',
    ] as const)
      expect(warningLine({ code })).toEqual({ key: code })
  })
  it('has our own text for scale-doubt', () => {
    expect(warningLine({ code: 'scale-doubt' })).toEqual({ key: 'scale-doubt' })
  })
  it('quotes the model for other', () => {
    expect(warningLine({ code: 'other', text: ' Kitchen units. ' })).toEqual({
      key: 'quoted',
      text: 'Kitchen units.',
    })
  })
  it('falls back for a code it does not know', () => {
    expect(warningLine({ code: 'brand-new', text: 'Look here.' })).toEqual({
      key: 'quoted',
      text: 'Look here.',
    })
    expect(warningLine({ code: 'brand-new' })).toEqual({ key: 'unknown' })
  })
  it('keeps the details of ours', () => {
    expect(
      warningLine({
        code: 'area-mismatch',
        room: 'Bathroom',
        labelled: 5.9,
        drawn: 6.4,
      }),
    ).toEqual({
      key: 'area-mismatch',
      room: 'Bathroom',
      labelled: 5.9,
      drawn: 6.4,
    })
    expect(warningLine({ code: 'scale-mismatch', percent: -7 })).toEqual({
      key: 'scale-mismatch',
      percent: 7,
    })
    expect(warningLine({ code: 'room-left-out', room: 'Study' })).toEqual({
      key: 'room-left-out',
      room: 'Study',
    })
    expect(warningLine({ code: 'openings-left-out', count: 2 })).toEqual({
      key: 'openings-left-out',
      count: 2,
    })
  })
  it('says a step in the floor with or without the room', () => {
    expect(warningLine({ code: 'height-step', room: 'Living room' })).toEqual({
      key: 'height-step',
      room: 'Living room',
    })
    expect(warningLine({ code: 'height-step', room: null })).toEqual({
      key: 'height-step-unnamed',
    })
  })
  it('counts the doors whose direction was guessed', () => {
    const line = warningLine({ code: 'door-direction', count: 3 })
    expect(line).toEqual({ key: 'door-direction', count: 3 })
    expect(warningText(line)).toContain('3')
  })
  it('has a sentence for every line but a quoted note', () => {
    expect(warningText({ key: 'sketch' })).not.toBe('')
    expect(warningText({ key: 'quoted', text: 'As written.' })).toBe('')
  })
  it('points at the room a line is about', () => {
    expect(
      roomOfLine({ key: 'area-mismatch', room: 'Hall', labelled: 1, drawn: 2 }),
    ).toBe('Hall')
    expect(roomOfLine({ key: 'sketch' })).toBeNull()
  })
})
