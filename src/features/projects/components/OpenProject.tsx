import { EditorScreen } from '#/features/editor/EditorScreen'
import { useOpenProject } from '../useOpenProject'
import { ProjectHeader } from './ProjectHeader'
import { ProjectNotices } from './ProjectNotices'
import type { Project, ProjectRepository } from '../repository'
import type { SessionUser } from '#/features/account/session'

/** A project in the editor, kept saved (into the account's `repository`) while it is open. */
export function OpenProject(props: {
  project: Project
  user: SessionUser
  repository: ProjectRepository
}) {
  const open = useOpenProject(props.project, props.repository)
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
          user={props.user}
          repository={props.repository}
          projectId={props.project.id}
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
