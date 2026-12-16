import { getLocale } from '#/paraglide/runtime'
import { useCoarsePointer } from '../phone/useCoarsePointer'
import { useEditor } from '../state/EditorStoreProvider'
import { tapeHint } from './tapeText'
import { useTapeReading } from './useTapeReading'

/** The hint line's words while measuring; read aloud with the line, which is a status. */
export function TapeHint() {
  const hasStart = useEditor((state) => state.tape?.a != null)
  const isTouch = useCoarsePointer()
  return tapeHint(useTapeReading(), hasStart, isTouch, getLocale())
}
