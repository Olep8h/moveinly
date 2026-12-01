import type { Page } from '@playwright/test'

/** One layout shift: its score, when (on the page's clock), and what moved. */
export interface LayoutShift {
  value: number
  time: number
  sources: { node: string; from: string; to: string }[]
}

/**
 * Records the page's layout shifts from its first paint on (Chromium only). `read` sums those
 * between two moments on the page's clock: `total` (null where layout shifts are not reported),
 * and `entries`, what moved, for a failure's message.
 */
export async function watchLayoutShifts(page: Page) {
  await page.addInitScript(() => {
    const target = window as unknown as { __shifts: LayoutShift[] | null }
    target.__shifts = null
    if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
      return
    target.__shifts = []
    const nameOf = (node: Node | null) => {
      if (!(node instanceof Element)) return node ? node.nodeName : 'gone'
      const id = node.id ? `#${node.id}` : ''
      const testId = node.getAttribute('data-testid')
      const classes = node.getAttribute('class')?.split(/\s+/).slice(0, 4)
      const text = node.textContent.trim().slice(0, 30)
      return `${node.tagName.toLowerCase()}${id}${testId ? `[data-testid=${testId}]` : ''}${classes?.length ? `.${classes.join('.')}` : ''} "${text}"`
    }
    const rectOf = (rect: DOMRectReadOnly) =>
      `${rect.x},${rect.y} ${rect.width}x${rect.height}`
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as unknown as {
          value: number
          hadRecentInput: boolean
          startTime: number
          sources: {
            node: Node | null
            previousRect: DOMRectReadOnly
            currentRect: DOMRectReadOnly
          }[]
        }
        if (shift.hadRecentInput) continue
        target.__shifts?.push({
          value: shift.value,
          time: shift.startTime,
          sources: shift.sources.map((source) => ({
            node: nameOf(source.node),
            from: rectOf(source.previousRect),
            to: rectOf(source.currentRect),
          })),
        })
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  return {
    /** Waits until the page's fonts are loaded; when that was, on the page's clock. */
    fontsReady: () =>
      page.evaluate(async () => {
        await document.fonts.ready
        return performance.now()
      }),
    /** The shifts from `from` to `to` (the page's clock; from the first paint by default). */
    async read(from = 0, to = Number.POSITIVE_INFINITY) {
      const all = await page.evaluate(
        () =>
          (window as unknown as { __shifts: LayoutShift[] | null }).__shifts,
      )
      const entries =
        all?.filter((entry) => entry.time >= from && entry.time <= to) ?? []
      return {
        total: all
          ? entries.reduce((sum, entry) => sum + entry.value, 0)
          : null,
        entries,
      }
    },
  }
}
