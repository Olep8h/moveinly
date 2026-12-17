import { EditorScreen } from '#/features/editor/EditorScreen'
import { PlanPdfNotice } from '#/features/planPdf/components/PlanPdfNotice'
import { EditorStartEntry } from '#/features/projectStart/components/EditorStartEntry'
import { useOpenProject } from '../useOpenProject'
import { FirstTour } from './FirstTour'
import { ProjectHeader } from './ProjectHeader'
import { PhoneLine } from './PhoneLine'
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
        <>
          <PlanPdfNotice pdf={open.pdf} />
          <FirstTour ownerId={props.user.id} />
          <ProjectNotices
            isNotInAccount={open.isNotInAccount}
            hasConflict={open.hasConflict}
            repairNotice={open.repairNotice}
            onDismissRepair={open.dismissRepairNotice}
            isOpenElsewhere={open.isOpenElsewhere}
          />
          <PhoneLine
            projectId={props.project.id}
            ownerId={props.user.id}
            name={open.name}
          />
          <EditorStartEntry
            ownerId={props.user.id}
            projectId={props.project.id}
          />
        </>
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
          onExportPdf={open.pdf.make}
          isMakingPdf={open.pdf.status === 'working'}
        />
      }
    />
  )
}
