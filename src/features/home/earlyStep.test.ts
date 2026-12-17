import { describe, expect, it } from 'vitest'
import { EARLY_STEP_SCRIPT, takeEarlyStep } from './earlyStep'

/** Runs the script as the page's head does, and gives back a way to click and the page's root. */
function page() {
  const marks = new Map<string, string>()
  const root = {
    getAttribute: (name: string) => marks.get(name) ?? null,
    setAttribute: (name: string, value: string) => void marks.set(name, value),
  }
  let onClick = (_event: unknown) => {}
  new Function('document', EARLY_STEP_SCRIPT)({
    documentElement: root,
    addEventListener: (_type: string, listener: typeof onClick) => {
      onClick = listener
    },
  })
  return {
    root,
    click: (step: string | null) =>
      onClick({
        target: {
          closest: () => (step === null ? null : { getAttribute: () => step }),
        },
      }),
  }
}

describe('a tap on a step before the page is alive', () => {
  it('is kept, the last one, and given once', () => {
    const { root, click } = page()
    click('0')
    click('3')
    expect(takeEarlyStep(root)).toBe(3)
    expect(takeEarlyStep(root)).toBeNull()
  })

  it('is not noted elsewhere on the page, nor once React answers', () => {
    const { root, click } = page()
    click(null)
    expect(takeEarlyStep(root)).toBeNull()
    click('2')
    expect(takeEarlyStep(root)).toBeNull()
  })
})
