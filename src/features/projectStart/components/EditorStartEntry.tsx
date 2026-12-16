import { Link } from '@tanstack/react-router'
import { Ruler, ScanLine } from 'lucide-react'
import { isBlankPlan } from '#/domain'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { usePlanDrafts } from '#/features/planFromPicture/usePlanDrafts'
import { m } from '#/paraglide/messages'

const LINK =
  'focus-visible:ring-ring rounded-sm font-medium underline-offset-2 outline-none hover:underline focus-visible:ring-2'

/**
 * In the editor, while the project is empty: the two ways that do not start from an empty plan,
 * with this project as the one to fill. The picture only when the server says the feature is on.
 */
export function EditorStartEntry(props: {
  ownerId: string
  projectId: string
}) {
  const drafts = usePlanDrafts(props.ownerId)
  const isEmpty = useEditor((state) => isBlankPlan(state.plan))
  if (!isEmpty) return null
  return (
    <div className="bg-secondary text-secondary-foreground flex flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 py-1.5 text-sm">
      <span className="flex items-center gap-2">
        <Ruler aria-hidden="true" className="size-4" />
        <Link
          to="/projects/new"
          search={{ start: 'size', into: props.projectId }}
          className={LINK}
        >
          {m.editor_start_size()}
        </Link>
      </span>
      {drafts.isOn === true && (
        <span className="flex items-center gap-2">
          <ScanLine aria-hidden="true" className="size-4" />
          <Link
            to="/projects/new"
            search={{ into: props.projectId }}
            className={LINK}
          >
            {m.picture_editor_start()}
          </Link>
          <span className="text-xs">{m.picture_beta()}</span>
        </span>
      )}
    </div>
  )
}
