import { m } from '#/paraglide/messages'
import type { CatchKind } from './snapCatch'

export const CATCH_NAMES: Record<CatchKind, () => string> = {
  corner: m.draw_catch_corner,
  middle: m.draw_catch_middle,
  wall: m.draw_catch_wall,
  inline: m.draw_catch_inline,
  square: m.draw_catch_square,
  straight: m.draw_catch_straight,
}
