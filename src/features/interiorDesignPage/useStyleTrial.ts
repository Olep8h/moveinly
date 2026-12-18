import { useState } from 'react'
import { toggleFirstRoundPick } from '#/features/taste/firstRound'

/** The quiz's first round on the guide page: what is picked, a third pick refused, the photo shown larger. */
export function useStyleTrial() {
  const [picks, setPicks] = useState<string[]>([])
  const [isRefused, setIsRefused] = useState(false)
  const [zoom, setZoom] = useState<{ id: string; from: HTMLElement } | null>(
    null,
  )
  return {
    picks,
    isRefused,
    zoom,
    toggle: (id: string) => {
      const next = toggleFirstRoundPick(picks, id)
      setIsRefused(next === 'too-many')
      if (next !== 'too-many') setPicks(next)
    },
    showLarger: (id: string, from: HTMLElement) => setZoom({ id, from }),
    closeLarger: () => setZoom(null),
  }
}
