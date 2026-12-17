import { describe, expect, it } from 'vitest'
import { takesFocusOnArrival } from './arrivalFocus'

// No DOM in unit tests: the rule only compares elements.
const ownerDocument = { body: {} }
const element = () => ({ ownerDocument }) as unknown as Element
const body = Object.assign(ownerDocument.body, {
  ownerDocument,
}) as unknown as Element

describe('takesFocusOnArrival', () => {
  it('takes the focus from the button that asked for the view', () => {
    const button = element()
    expect(takesFocusOnArrival(button, button)).toBe(true)
  })

  it('takes it when nothing has it: the plan it was on has gone, or Safari gave it to no button', () => {
    expect(takesFocusOnArrival(element(), body)).toBe(true)
    expect(takesFocusOnArrival(body, body)).toBe(true)
    expect(takesFocusOnArrival(element(), null)).toBe(true)
  })

  it('leaves it where the person moved it while the view was loading', () => {
    expect(takesFocusOnArrival(element(), element())).toBe(false)
    expect(takesFocusOnArrival(body, element())).toBe(false)
  })
})
