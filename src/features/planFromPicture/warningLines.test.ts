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
  it('has our own text for scale-doubt, with what disagrees', () => {
    const plain = warningLine({
      code: 'scale-doubt',
      used: null,
      other: null,
      room: null,
    })
    expect(plain).toEqual({
      key: 'scale-doubt',
      used: null,
      other: null,
      room: null,
    })
    expect(warningText(plain)).toBe(
      'The numbers on the sheet do not agree with each other. Check one length you know, such as the width of a door.',
    )
    const room = warningLine({
      code: 'scale-doubt',
      used: 'area',
      other: { source: 'scale-bar', percent: -9 },
      room: {
        name: 'Pokoj',
        labelled: 8.61,
        byScale: 7.2,
        source: 'scale-bar',
      },
    })
    expect(roomOfLine(room)).toBe('Pokoj')
    expect(warningText(room)).toBe(
      'The numbers on the sheet do not agree with each other: by the scale bar, Pokoj comes to 7.2 m², but the sheet says 8.6 m². The draft follows the room areas. Check one length you know, such as the width of a door.',
    )
    const readings = warningLine({
      code: 'scale-doubt',
      used: 'dimension',
      other: { source: 'scale-bar', percent: 12 },
      room: null,
    })
    expect(warningText(readings)).toBe(
      'The numbers on the sheet do not agree with each other: sizes by the scale bar and by the written dimensions differ by 12 %. The draft follows the written dimensions. Check one length you know, such as the width of a door.',
    )
  })
  it('says when two readings of one kind disagree', () => {
    const line = warningLine({
      code: 'scale-doubt',
      used: 'area',
      other: { source: 'area', percent: -13 },
      room: null,
    })
    expect(warningText(line)).toBe(
      'The room areas written on the sheet do not agree with each other: by some of them, sizes come out 13 % different. The draft follows the room areas. Check one length you know, such as the width of a door.',
    )
  })
  it('reads a scale-doubt from an older app as a plain one', () => {
    expect(warningLine({ code: 'scale-doubt' })).toEqual({
      key: 'scale-doubt',
      used: null,
      other: null,
      room: null,
    })
  })
  it('names a dashed partition with or without its room', () => {
    const line = warningLine({
      code: 'dashed-partition',
      room: 'Obytný prostor',
    })
    expect(line).toEqual({ key: 'dashed-partition', room: 'Obytný prostor' })
    expect(roomOfLine(line)).toBe('Obytný prostor')
    expect(warningLine({ code: 'dashed-partition', room: null })).toEqual({
      key: 'dashed-partition-unnamed',
    })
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
    const mismatch = warningLine({
      code: 'scale-mismatch',
      percent: -7,
      used: 'scale-bar',
      labelled: 52.3,
      drawn: 45.4,
    })
    expect(mismatch).toEqual({
      key: 'scale-mismatch',
      used: 'scale-bar',
      labelled: 52.3,
      drawn: 45.4,
    })
    expect(warningText(mismatch)).toBe(
      'The room areas written on the sheet add up to 52.3 m², but by the scale bar the same rooms come to 45.4 m². Check one length you know, such as the width of a door.',
    )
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
