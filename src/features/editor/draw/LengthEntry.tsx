import { useEditor } from '../state/EditorStoreProvider'
import { openDraft } from './openDraft'
import { LengthEntryField } from './LengthEntryField'

/** The field for the exact length of what is being drawn, opened by the first digit typed. */
export function LengthEntry() {
  const digit = useEditor((state) => state.lengthEntry)
  const draftRect = useEditor((state) => state.draftRect)
  const draftWall = useEditor((state) => state.draftWall)
  const draftPolygon = useEditor((state) => state.draftPolygon)
  const draft = openDraft({ draftRect, draftWall, draftPolygon })
  if (digit === null || !draft) return null
  return <LengthEntryField digit={digit} draft={draft} />
}
