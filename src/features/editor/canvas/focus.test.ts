import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  EDITOR_CANVAS_ID,
  focusEditorCanvas,
  forgetOwedFocus,
  takeOwedFocus,
} from './focus'

/** Just enough of a page: one canvas that may or may not be there, and where the focus is. */
type Focusable = { id?: string; focus?: () => void }

function fakePage() {
  const body: Focusable = {}
  const page = Object.assign(new EventTarget(), {
    body,
    activeElement: body,
    canvas: null as Focusable | null,
    getElementById: (id: string) =>
      id === EDITOR_CANVAS_ID ? page.canvas : null,
  })
  return page
}

function fakeCanvas(page: ReturnType<typeof fakePage>) {
  const canvas = {
    id: EDITOR_CANVAS_ID,
    focus: vi.fn(() => {
      page.activeElement = canvas
    }),
  }
  return canvas
}

describe('the focus owed to a canvas that is still loading', () => {
  let page: ReturnType<typeof fakePage>
  beforeEach(() => {
    page = fakePage()
    vi.stubGlobal('document', page)
  })
  afterEach(() => {
    forgetOwedFocus()
    vi.unstubAllGlobals()
  })

  it('is taken by the canvas once it is there', () => {
    focusEditorCanvas()
    const canvas = fakeCanvas(page)
    page.canvas = canvas
    takeOwedFocus(canvas as unknown as HTMLElement)
    expect(canvas.focus).toHaveBeenCalledOnce()
  })

  it('is forgotten when the focus goes somewhere else meanwhile', () => {
    focusEditorCanvas()
    page.dispatchEvent(new Event('focusin'))
    const canvas = fakeCanvas(page)
    takeOwedFocus(canvas as unknown as HTMLElement)
    expect(canvas.focus).not.toHaveBeenCalled()
  })

  it('is forgotten when the editor goes away, with its listener', () => {
    const removed = vi.spyOn(page, 'removeEventListener')
    focusEditorCanvas()
    forgetOwedFocus()
    expect(removed).toHaveBeenCalledWith('focusin', forgetOwedFocus)
    // The next editor's canvas does not take a focus that was owed to the last one.
    const canvas = fakeCanvas(page)
    takeOwedFocus(canvas as unknown as HTMLElement)
    expect(canvas.focus).not.toHaveBeenCalled()
  })
})
