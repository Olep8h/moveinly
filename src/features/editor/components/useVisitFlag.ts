import { useState } from 'react'
import { readVisitFlag, visitStorage, writeVisitFlag } from './visitFlags'
import type { PanelFlag } from './visitFlags'

/** A yes/no choice that lasts for the visit (see `visitFlags.ts`). Browser only, as the editor is. */
export function useVisitFlag(
  key: PanelFlag,
  fallback: boolean,
): readonly [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() =>
    readVisitFlag(visitStorage(), key, fallback),
  )
  const set = (next: boolean) => {
    setValue(next)
    writeVisitFlag(visitStorage(), key, next)
  }
  return [value, set] as const
}
