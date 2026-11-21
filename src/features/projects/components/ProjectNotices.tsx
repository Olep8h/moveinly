import { Link } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { EditorNotice } from './EditorNotice'

/** What the editor has to tell about the open project: where it stands with the account, what was repaired, another tab. */
export function ProjectNotices(props: {
  isNotInAccount: boolean
  hasConflict: boolean
  repairNotice: { count: number; isFromImport: boolean } | null
  onDismissRepair: () => void
  isOpenElsewhere: boolean
}) {
  const { repairNotice } = props
  return (
    <>
      {props.isNotInAccount && !props.hasConflict && (
        <EditorNotice role="status">
          {m.sync_editor_not_in_account()}
          <Button asChild variant="outline" size="xs">
            <Link to="/projects">{m.projects_title()}</Link>
          </Button>
        </EditorNotice>
      )}
      {props.hasConflict && (
        <EditorNotice role="alert">
          {m.sync_editor_conflict()}
          <Button asChild variant="outline" size="xs">
            <Link to="/projects">{m.sync_resolve()}</Link>
          </Button>
        </EditorNotice>
      )}
      {repairNotice && (
        <EditorNotice role="status">
          {repairNotice.isFromImport
            ? m.projects_import_repaired({ count: repairNotice.count })
            : m.projects_repaired({ count: repairNotice.count })}
          <Button variant="outline" size="xs" onClick={props.onDismissRepair}>
            {m.projects_dismiss()}
          </Button>
        </EditorNotice>
      )}
      {props.isOpenElsewhere && (
        <EditorNotice role="alert" hasIcon>
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          {m.projects_open_elsewhere()}
        </EditorNotice>
      )}
    </>
  )
}
