import { EmptyState } from '#/components/states/EmptyState'
import { TellUsLink } from '#/features/feedback/components/TellUsLink'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'
import { ItemsPanel } from './ItemsPanel'
import { RoomsPanel } from './RoomsPanel'
import { StructureLock } from './StructureLock'
import { UnderlayPanel } from './UnderlayPanel'

/**
 * The "Project" tab of the left panel: the lists of rooms and furniture, the lock of the whole
 * building and the plan image, one under another with thin lines between them. The tab scrolls as
 * a whole.
 */
export function ProjectTab() {
  const isEmpty = useEditor(
    (state) =>
      state.plan.rooms.length === 0 &&
      state.plan.walls.length === 0 &&
      state.plan.structures.length === 0 &&
      state.plan.items.length === 0,
  )
  return (
    <div className="flex flex-col divide-y">
      {isEmpty && (
        <EmptyState
          picture="plan"
          text={m.editor_project_tab_empty()}
          className="py-4"
        />
      )}
      <RoomsPanel />
      <StructureLock />
      <ItemsPanel />
      <UnderlayPanel />
      {/* Under 1280 px the header has no room for its feedback icon: the form opens from here. */}
      <div className="px-1 py-2 xl:hidden">
        <TellUsLink label={m.feedback_open()} className="px-1" />
      </div>
    </div>
  )
}
