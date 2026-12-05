import { describe, expect, it } from 'vitest'
import { afterTransition, isPlainClick, waitForNext } from './projectTransition'

const click = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
}

describe('isPlainClick', () => {
  it('is a plain primary click', () => {
    expect(isPlainClick(click)).toBe(true)
  })

  it('leaves a new tab, a new window, a download and another button to the browser', () => {
    expect(isPlainClick({ ...click, metaKey: true })).toBe(false)
    expect(isPlainClick({ ...click, ctrlKey: true })).toBe(false)
    expect(isPlainClick({ ...click, shiftKey: true })).toBe(false)
    expect(isPlainClick({ ...click, altKey: true })).toBe(false)
    expect(isPlainClick({ ...click, button: 1 })).toBe(false)
    expect(isPlainClick({ ...click, defaultPrevented: true })).toBe(false)
  })
})

describe('waitForNext', () => {
  it('answers as soon as the next screen has what continues', async () => {
    let ready = false
    setTimeout(() => (ready = true), 30)
    const started = Date.now()
    const found = await waitForNext(() => (ready ? 'next' : null), 1000)
    expect(found).toBe('next')
    expect(Date.now() - started).toBeLessThan(500)
  })

  it('stops waiting at the limit, so the page is never held', async () => {
    const started = Date.now()
    expect(await waitForNext(() => null, 60)).toBe(null)
    expect(Date.now() - started).toBeLessThan(400)
  })
})

describe('afterTransition', () => {
  it('resolves at once while no transition runs', async () => {
    await expect(afterTransition()).resolves.toBeUndefined()
  })
})
