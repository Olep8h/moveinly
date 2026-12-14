import type { Locator } from '@playwright/test'

/**
 * A touchpad pinch as Safari on macOS sends it: `gesturestart`, a `gesturechange` per scale (each
 * since the start), `gestureend`, at the middle of `target` (WebKit's `GestureEvent` carries the
 * point and the scale). Any browser can play it, so Chromium checks the zoom too. Answers whether
 * the page's own zoom was stopped.
 */
export function safariPinch(target: Locator, scales: number[]) {
  return target.evaluate((element, steps) => {
    const box = element.getBoundingClientRect()
    const point = {
      clientX: box.left + box.width / 2,
      clientY: box.top + box.height / 2,
    }
    const send = (type: string, scale: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.assign(event, { scale, ...point })
      element.dispatchEvent(event)
      return event.defaultPrevented
    }
    const stopped = send('gesturestart', 1)
    for (const scale of steps) send('gesturechange', scale)
    send('gestureend', steps.at(-1) ?? 1)
    return stopped
  }, scales)
}
