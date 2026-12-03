import { useState } from 'react'
import {
  readVisitChoice,
  readVisitFlag,
  visitStorage,
  writeVisitFlag,
} from './visitFlags'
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

/** A choice that lasts for the visit and is null until the person makes it. Browser only. */
export function useVisitChoice(
  key: PanelFlag,
): readonly [boolean | null, (value: boolean) => void] {
  const [value, setValue] = useState(() => readVisitChoice(visitStorage(), key))
  const set = (next: boolean) => {
    setValue(next)
    writeVisitFlag(visitStorage(), key, next)
  }
  return [value, set] as const
}
