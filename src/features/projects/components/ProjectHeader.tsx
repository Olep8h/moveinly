import { useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, Download } from 'lucide-react'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { Button } from '#/components/ui/button'
import { LogoLink } from '#/features/account/components/LogoLink'
import { FirstProductNote } from '#/features/editor/firstSuccess/FirstProductNote'
import { ShoppingButton } from '#/features/products/components/ShoppingButton'
import { m } from '#/paraglide/messages'
import { MAX_PROJECT_NAME_LENGTH } from '../repository'
import { EditorGettingStarted } from './EditorGettingStarted'
import { SaveIndicator } from './SaveIndicator'
import type { SaveStatus } from '../autosave'
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository } from '../repository'
import { useProjectTransition } from '../useProjectTransition'

/**
 * The top bar of an open project: the logo, the way back, its name, "Getting started", whether it is saved,
 * the shopping list with its sum, export. It is rendered inside the editor's store (`EditorScreen`).
 */
export function ProjectHeader(props: {
  user: SessionUser
  repository: ProjectRepository
  projectId: string
  name: string
  onTypeName: (text: string) => void
  onCommitName: (text: string) => void
  saveStatus: SaveStatus
  onRetrySave: () => void
  onExport: () => void
}) {
  const backRef = useRef<HTMLAnchorElement>(null)
  const transition = useProjectTransition()
  return (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <LogoLink variant="compact" />
        <div className="flex min-w-0 items-center gap-1">
          <Button asChild variant="ghost" size="sm" className="shrink-0">
            <Link
              ref={backRef}
              to="/projects"
              title={m.projects_back()}
              // A1: the editor goes back into the project's card.
              onClick={(event) => transition.back(event, props.projectId)}
            >
              <ChevronLeft />
              {/* Under 1024 px only the arrow: the project's name needs the room. */}
              <span className="sr-only lg:not-sr-only">
                {m.projects_back()}
              </span>
            </Link>
          </Button>
          {/* From 1280 px only: under it the bar is full in Czech (a failed save, a sum in two
              currencies), and the form is in the "Project" tab instead (`ProjectTab`). */}
          <FeedbackButton
            size="small"
            className="hidden shrink-0 xl:inline-flex"
          />
          <span className="bg-border mx-1 h-5 w-px" aria-hidden="true" />
          <input
            type="text"
            value={props.name}
            maxLength={MAX_PROJECT_NAME_LENGTH}
            aria-label={m.projects_name_label()}
            data-testid="project-name"
            className="hover:border-input focus-visible:border-input focus-visible:ring-ring h-8 w-56 min-w-0 rounded-md border border-transparent px-2 text-sm font-semibold outline-none focus-visible:ring-2"
            onChange={(event) => props.onTypeName(event.currentTarget.value)}
            onBlur={(event) => props.onCommitName(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
        </div>
      </div>
      <div className="flex items-center justify-self-end gap-2">
        <EditorGettingStarted
          user={props.user}
          repository={props.repository}
          projectId={props.projectId}
          // The button is gone (the list hidden, or all done): the focus goes to the way back.
          afterHide={() => backRef.current?.focus()}
        />
        <SaveIndicator status={props.saveStatus} onRetry={props.onRetrySave} />
        {/* Under 1280 px a failed save takes the room of the sum. */}
        {/* A8: the project's first product is noted under the list it went to. */}
        <div className="relative shrink-0">
          <ShoppingButton compact={props.saveStatus === 'error'} />
          <FirstProductNote />
        </div>
        <Button
          variant="ghost"
          size="sm"
          // Its name first: under 1536 px the button is only an icon.
          title={`${m.projects_export()}. ${m.projects_export_note()}`}
          onClick={props.onExport}
        >
          <Download />
          {/* Under 1536 px only the icon (its name stays for a screen reader). */}
          <span className="sr-only 2xl:not-sr-only">{m.projects_export()}</span>
        </Button>
        <LocaleSwitcher />
      </div>
    </>
  )
}
