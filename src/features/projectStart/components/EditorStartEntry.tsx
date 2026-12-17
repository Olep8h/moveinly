import { Link } from '@tanstack/react-router'
import { Ruler, ScanLine } from 'lucide-react'
import { isBlankPlan } from '#/domain'
import { useIsPhoneLayout } from '#/features/editor/phone/EditorLayoutContext'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { usePlanDrafts } from '#/features/planFromPicture/usePlanDrafts'
import { m } from '#/paraglide/messages'

const LINK =
  'focus-visible:ring-ring rounded-sm font-medium underline-offset-2 outline-none hover:underline focus-visible:ring-2'

/**
 * In the editor, while the project is empty: the two ways that do not start from an empty plan,
 * with this project as the one to fill. The picture only when the server says the feature is on.
 * It lies over the plan, where the selection's panel stands later, and takes no room in the page:
 * it goes with the first room, and the plan must not jump under the pointer then. A phone, where
 * nothing is drawn, has it as a line over the plan.
 */
export function EditorStartEntry(props: {
  ownerId: string
  projectId: string
}) {
  const drafts = usePlanDrafts(props.ownerId)
  const isEmpty = useEditor((state) => isBlankPlan(state.plan))
  const isPhone = useIsPhoneLayout()
  if (!isEmpty) return null
  return (
    <div className={isPhone ? undefined : 'relative z-10 h-0 shrink-0'}>
      <div
        data-testid="start-entry"
        className={`bg-secondary text-secondary-foreground flex gap-x-6 gap-y-1 text-sm ${
          isPhone
            ? 'flex-wrap items-center justify-center px-4 py-1.5'
            : 'absolute top-4 right-4 max-w-64 flex-col items-start rounded-xl px-3 py-2 shadow-sm'
        }`}
      >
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
    </div>
  )
}
