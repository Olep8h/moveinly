import { stepForKey } from './stepper'
import { HOME_DWELL, useStepPlayer } from './autoplay/useStepPlayer'
import { useHomeVisit } from './useHomeVisit'
import { useTakeOver } from './autoplay/useTakeOver'
import type { KeyboardEvent, RefObject } from 'react'

/**
 * What the home page's stage shows. From the overview (H1) the steps play by themselves once
 * (`autoplay/stepPlayer.ts`) until the visitor does anything in the demo; from then on they change
 * only by hand: a click or tap, "Next step", or the arrow keys, Home and End on the list, which also
 * move the focus to the step they pick.
 */
export function useStepper(stageRef: RefObject<HTMLElement | null>) {
  const { player, ...state } = useStepPlayer(stageRef)
  const { pick } = player
  useHomeVisit(player.state())

  return {
    ...state,
    dwell: HOME_DWELL,
    /** Playing, but standing still for now: what moves on the stage stands still too. */
    isHeld: state.canToggle && !state.isMoving,
    pick,
    /** "Next step": the one after, from the last back to the first; the first after the overview. */
    next: player.next,
    toggle: player.toggle,
    /** Spread on the list and on the stage: anything the visitor does there takes over. */
    takeOverProps: useTakeOver(player.takeOver),
    /** On the list of steps: the arrows, Home and End pick a step and take the focus to it. */
    onListKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const target = stepForKey(event.key, state.step, HOME_DWELL.length)
      if (target === null) return
      event.preventDefault()
      pick(target)
      Array.from(event.currentTarget.querySelectorAll('button'))
        .at(target)
        ?.focus()
    },
  }
}
