import { Link } from '@tanstack/react-router'
import { ScanLine } from 'lucide-react'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { usePlanDrafts } from '../usePlanDrafts'
import { isEmptyPlan } from '../useUseDraft'

/**
 * In the editor, while the project is empty: "Start from your plan" leads to the guided page with
 * this project as the one to fill. Not there when the feature is off or the server did not say.
 */
export function EditorPictureEntry(props: {
  ownerId: string
  projectId: string
}) {
  const drafts = usePlanDrafts(props.ownerId)
  const isEmpty = useEditor((state) => isEmptyPlan(state.plan))
  if (drafts.isOn !== true || !isEmpty) return null
  return (
    <div className="bg-secondary text-secondary-foreground flex items-center justify-center gap-2 px-4 py-1.5 text-sm">
      <ScanLine aria-hidden="true" className="size-4" />
      <Link
        to="/projects/new"
        search={{ into: props.projectId }}
        className="focus-visible:ring-ring rounded-sm font-medium underline-offset-2 outline-none hover:underline focus-visible:ring-2"
      >
        {m.picture_editor_start()}
      </Link>
      <span className="text-xs">{m.picture_beta()}</span>
    </div>
  )
}
