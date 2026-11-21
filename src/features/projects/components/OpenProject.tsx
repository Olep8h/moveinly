import { EditorScreen } from '#/features/editor/EditorScreen'
import { useOpenProject } from '../useOpenProject'
import { ProjectHeader } from './ProjectHeader'
import { ProjectNotices } from './ProjectNotices'
import type { Project } from '../repository'

/** A project in the editor, kept saved while it is open. */
export function OpenProject(props: { project: Project }) {
  const open = useOpenProject(props.project)
  return (
    <EditorScreen
      store={open.store}
      banner={
        <ProjectNotices
          isNotInAccount={open.isNotInAccount}
          hasConflict={open.hasConflict}
          repairNotice={open.repairNotice}
          onDismissRepair={open.dismissRepairNotice}
          isOpenElsewhere={open.isOpenElsewhere}
        />
      }
      header={
        <ProjectHeader
          name={open.name}
          onTypeName={open.typeName}
          onCommitName={open.commitName}
          saveStatus={open.saveStatus}
          onRetrySave={open.retrySave}
          onExport={open.exportToFile}
        />
      }
    />
  )
}
