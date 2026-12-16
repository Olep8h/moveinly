import { useMemo } from 'react'
import { useEditor } from '../state/EditorStoreProvider'
import { tapeReading } from './tapeReading'
import type { TapeReading } from './tapeReading'

export function useTapeReading(): TapeReading | null {
  const plan = useEditor((state) => state.plan)
  const tape = useEditor((state) => state.tape)
  return useMemo(() => tapeReading(plan, tape), [plan, tape])
}
