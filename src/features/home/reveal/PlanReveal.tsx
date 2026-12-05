import { useMemo } from 'react'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { RevealBudget } from './RevealBudget'
import { RevealFurniture } from './RevealFurniture'
import { RevealRooms } from './RevealRooms'
import { RevealStructure } from './RevealStructure'
import { revealContent } from './revealContent'
import { useRevealCounts } from './useRevealCounts'

/**
 * H1, "the plan draws itself": the home page's picture of the whole way, a flat's plan with its
 * doors and windows, furniture to size, a product's price and a room's budget. Prerendered as it
 * ends; it plays once per visit from the first paint (`revealMark.ts`, CSS in `src/styles.css`), in
 * 4.1 s, and a click or a key ends it. Under reduced motion it is shown as it ends.
 */
export function PlanReveal() {
  const locale = getLocale()
  const content = useMemo(() => revealContent(locale), [locale])
  const counts = useRevealCounts(content)
  return (
    <svg
      viewBox="-8 0 568 470"
      role="img"
      aria-label={m.home_reveal_label()}
      className="block h-auto w-full overflow-visible"
    >
      <RevealStructure
        content={content}
        widthRef={counts.widthRef}
        depthRef={counts.depthRef}
      />
      <RevealRooms content={content} />
      <RevealFurniture />
      <RevealBudget
        content={content}
        spentRef={counts.spentRef}
        barRef={counts.barRef}
      />
    </svg>
  )
}
