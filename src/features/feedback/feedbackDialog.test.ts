import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closeFeedback,
  feedbackDialogState,
  openFeedback,
  subscribeFeedbackDialog,
  takeOpener,
} from './feedbackDialog'

afterEach(() => {
  closeFeedback()
  takeOpener()
})

describe('the feedback dialog', () => {
  it('opens with the topic it was asked for, and closes', () => {
    openFeedback({ topic: 'kind' })
    expect(feedbackDialogState()).toMatchObject({ isOpen: true, topic: 'kind' })
    closeFeedback()
    expect(feedbackDialogState().isOpen).toBe(false)
  })

  it('opens without a topic from the header', () => {
    openFeedback()
    expect(feedbackDialogState()).toMatchObject({ isOpen: true, topic: null })
  })

  it('counts each opening, so the form starts afresh', () => {
    openFeedback()
    const first = feedbackDialogState().opening
    closeFeedback()
    openFeedback({ topic: 'bug' })
    expect(feedbackDialogState().opening).toBe(first + 1)
  })

  it('tells its listeners, until they leave', () => {
    const listener = vi.fn()
    const leave = subscribeFeedbackDialog(listener)
    openFeedback()
    closeFeedback()
    leave()
    openFeedback()
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('hands the element that opened it back once, for the focus', () => {
    const opener = { focus: vi.fn() } as unknown as HTMLElement
    openFeedback({ from: opener })
    expect(takeOpener()).toBe(opener)
    expect(takeOpener()).toBeNull()
  })
})
