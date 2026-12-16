import { useEffect, useState, useSyncExternalStore } from 'react'
import { warmStylePhotos } from '../pictures/stylePhotos'
import { REVEAL_MARK } from '../reveal/revealMark'
import { HOME_STEPS } from '../steps'
import { overviewDwell, stepDwell } from './dwell'
import { isStageSeen } from './stageSeen'
import { createStepPlayer } from './stepPlayer'
import type { RefObject } from 'react'

const LESS_MOTION = '(prefers-reduced-motion: reduce)'
/** How often the observer looks while the stage comes in or goes out. */
const LOOK_AT = [0, 0.25, 0.4, 0.5, 0.6, 0.75, 1]

/** How long each step stands while the steps play by themselves, ms. */
export const HOME_DWELL = HOME_STEPS.map(({ demoMs }) => stepDwell(demoMs))

const createHomePlayer = () =>
  createStepPlayer({
    dwell: HOME_DWELL,
    overviewMs: () =>
      overviewDwell(document.documentElement.hasAttribute(REVEAL_MARK)),
  })

/**
 * The home page's player (`stepPlayer.ts`), told by the browser whether the stage is on the screen,
 * the tab is seen and motion is welcome. Prerendered, and in the first render, it stands still.
 */
export function useStepPlayer(stageRef: RefObject<HTMLElement | null>) {
  const [player] = useState(createHomePlayer)
  const state = useSyncExternalStore(
    player.subscribe,
    player.state,
    player.state,
  )

  useEffect(() => {
    const lessMotion = window.matchMedia(LESS_MOTION)
    const onMotion = () => player.allow({ motion: !lessMotion.matches })
    const onTab = () =>
      player.allow({ tabSeen: document.visibilityState === 'visible' })
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries.at(-1)
        if (!last) return
        const onScreen = isStageSeen({
          shown: last.intersectionRect.height,
          stage: last.boundingClientRect.height,
          screen: window.innerHeight,
        })
        if (onScreen) warmStylePhotos()
        player.allow({ onScreen })
      },
      { threshold: LOOK_AT },
    )
    onMotion()
    onTab()
    if (stageRef.current) observer.observe(stageRef.current)
    lessMotion.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onTab)
    return () => {
      observer.disconnect()
      lessMotion.removeEventListener('change', onMotion)
      document.removeEventListener('visibilitychange', onTab)
      player.allow({ onScreen: false })
    }
  }, [player, stageRef])

  return { ...state, player }
}
