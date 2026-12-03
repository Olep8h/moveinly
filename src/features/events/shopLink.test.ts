import { beforeEach, describe, expect, it, vi } from 'vitest'
import { track } from './track'
import { shopLinkEvents } from './shopLink'

vi.mock('./track', () => ({ track: vi.fn() }))

describe('shopLinkEvents', () => {
  beforeEach(() => vi.mocked(track).mockClear())

  it('counts a shop opened by a click, a tap or Enter', () => {
    shopLinkEvents.onClick()
    expect(track).toHaveBeenCalledWith('shop_opened')
  })

  it('counts a middle click, not a right click', () => {
    shopLinkEvents.onAuxClick({ button: 2 })
    expect(track).not.toHaveBeenCalled()
    shopLinkEvents.onAuxClick({ button: 1 })
    expect(track).toHaveBeenCalledTimes(1)
  })

  it('never stops the link from opening', () => {
    const event = { button: 1, preventDefault: vi.fn() }
    shopLinkEvents.onAuxClick(event)
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})
