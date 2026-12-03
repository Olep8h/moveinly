// A shop's page opened from the app (a product's "Shop" link, partner or not): the funnel's
// `shop_opened`, once a day. Spread on the link (`{...shopLinkEvents}`); the handlers only count,
// they never hold the link back.
import { track } from './track'

export const shopLinkEvents = {
  /** A click, a tap, or Enter on the link. */
  onClick: () => track('shop_opened'),
  /** A middle click opens the link in a new tab without a click event. */
  onAuxClick: (event: { button: number }) => {
    if (event.button === 1) track('shop_opened')
  },
}
