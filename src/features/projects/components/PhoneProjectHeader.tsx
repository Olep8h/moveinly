import { Link } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { FirstProductNote } from '#/features/editor/firstSuccess/FirstProductNote'
import { ShoppingButton } from '#/features/products/components/ShoppingButton'
import { m } from '#/paraglide/messages'
import { MAX_PROJECT_NAME_LENGTH } from '../repository'
import { PhoneProjectMenu } from './PhoneProjectMenu'
import { SaveIndicator } from './SaveIndicator'
import type { SaveStatus } from '../autosave'
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository } from '../repository'

/**
 * The top bar of an open project on a phone (finding 1 of the mobile audit): the way back, the
 * name (16 px, so iOS does not zoom into it), then, after the Plan / 3D switch the editor puts in
 * the middle, the shopping list and "⋯" with the rest (getting started, export, language,
 * feedback). "Saved" is not shown; a failed save and its "Try again" are.
 */
export function PhoneProjectHeader(props: {
  user: SessionUser
  repository: ProjectRepository
  projectId: string
  name: string
  onTypeName: (text: string) => void
  onCommitName: (text: string) => void
  saveStatus: SaveStatus
  onRetrySave: () => void
  onExport: () => void
  onExportPdf: () => void
}) {
  return (
    <>
      <div className="flex min-w-0 items-center gap-0.5">
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="-ml-1 shrink-0"
        >
          <Link
            to="/projects"
            aria-label={m.projects_back()}
            title={m.projects_back()}
          >
            <ChevronLeft />
          </Link>
        </Button>
        <input
          type="text"
          value={props.name}
          maxLength={MAX_PROJECT_NAME_LENGTH}
          aria-label={m.projects_name_label()}
          data-testid="project-name"
          className="hover:border-input focus-visible:border-input focus-visible:ring-ring h-8 w-full min-w-0 truncate rounded-md border border-transparent px-1.5 text-base font-semibold outline-none focus-visible:ring-2"
          onChange={(event) => props.onTypeName(event.currentTarget.value)}
          onBlur={(event) => props.onCommitName(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
      </div>
      <div className="flex items-center gap-0.5 justify-self-end">
        {props.saveStatus === 'error' && (
          <SaveIndicator status="error" onRetry={props.onRetrySave} />
        )}
        <div className="relative shrink-0">
          <ShoppingButton compact />
          <FirstProductNote />
        </div>
        <PhoneProjectMenu
          user={props.user}
          repository={props.repository}
          projectId={props.projectId}
          onExport={props.onExport}
          onExportPdf={props.onExportPdf}
        />
      </div>
    </>
  )
}
