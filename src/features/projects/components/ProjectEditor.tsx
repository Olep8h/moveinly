import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronLeft, CircleAlert, Download, Loader } from 'lucide-react'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
import { EditorScreen } from '#/features/editor/EditorScreen'
import { createEditorStore } from '#/features/editor/state/editorStore'
import { m } from '#/paraglide/messages'
import { createAutosave } from '../autosave'
import { browserStorage } from '../browserStorage'
import { downloadProject } from '../download'
import { MAX_PROJECT_NAME_LENGTH, cleanProjectName } from '../repository'
import type { PlanDocument } from '#/domain'
import type { SaveStatus } from '../autosave'
import type { Project } from '../repository'

/** Changes are stored this long after the last one: a drag is one save, not a hundred. */
const AUTOSAVE_DELAY_MS = 600

/**
 * Opens a project from this browser in the editor and keeps it saved.
 * Browser only (it reads IndexedDB): render it inside `ClientOnly`.
 */
export function ProjectEditor({ projectId }: { projectId: string }) {
  const { repository } = browserStorage()
  const project = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => repository.get(projectId),
    // The editor is the owner of the plan while it is open: read once, never from a cache.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })

  if (project.isPending) return <Message text={m.projects_loading()} />
  if (project.isError)
    return <Message isProblem text={m.projects_storage_error()} />
  if (!project.data)
    return (
      <Message
        isProblem
        title={m.projects_not_found_title()}
        text={m.projects_not_found_text()}
      />
    )
  const { plan } = project.data
  if (!plan)
    return (
      <Message
        isProblem
        title={project.data.name}
        text={m.projects_unreadable()}
      />
    )
  return <OpenProject key={projectId} project={{ ...project.data, plan }} />
}

/** A full-page note instead of the editor: loading, or why the project cannot be shown. */
function Message(props: { title?: string; text: string; isProblem?: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      {props.title && (
        <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
      )}
      <p
        role={props.isProblem ? 'alert' : 'status'}
        className="text-muted-foreground text-pretty"
      >
        {props.text}
      </p>
      {props.isProblem && (
        <Button asChild variant="secondary" className="mt-2">
          <Link to="/projects">{m.projects_back()}</Link>
        </Button>
      )}
    </main>
  )
}

function OpenProject({ project }: { project: Project }) {
  const { repository, images } = browserStorage()
  const [store] = useState(() =>
    createEditorStore({ images, plan: project.plan }),
  )
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [name, setName] = useState(project.name)
  const autosaveRef = useRef<ReturnType<
    typeof createAutosave<PlanDocument>
  > | null>(null)

  useEffect(() => {
    const autosave = createAutosave<PlanDocument>({
      delayMs: AUTOSAVE_DELAY_MS,
      save: (plan) => repository.savePlan(project.id, plan),
      onStatus: setStatus,
    })
    autosaveRef.current = autosave
    const unsubscribe = store.subscribe((state, previous) => {
      if (state.plan !== previous.plan) autosave.schedule(state.plan)
    })
    void store.getState().loadUnderlayImage()

    // Leaving the page, switching tabs or apps: store what is waiting right away.
    const flush = () => void autosave.flush()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)

    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
      // Going back to the list: finish saving first, then stop.
      void autosave.flush().finally(() => autosave.dispose())
    }
  }, [store, repository, project.id])

  const rename = (text: string) => {
    const cleaned = cleanProjectName(text)
    // A blank name is not a name: keep the one there was.
    if (cleaned === '') return setName(project.name)
    setName(cleaned)
    void repository.rename(project.id, cleaned)
  }

  return (
    <EditorScreen
      store={store}
      header={
        <>
          <div className="flex min-w-0 items-center gap-1">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="-ml-2 shrink-0"
            >
              <Link to="/projects">
                <ChevronLeft />
                {m.projects_back()}
              </Link>
            </Button>
            <span className="bg-border mx-1 h-5 w-px" aria-hidden="true" />
            <input
              type="text"
              value={name}
              maxLength={MAX_PROJECT_NAME_LENGTH}
              aria-label={m.projects_name_label()}
              data-testid="project-name"
              className="hover:border-input focus-visible:border-input focus-visible:ring-ring h-8 w-56 min-w-0 rounded-md border border-transparent px-2 text-sm font-semibold outline-none focus-visible:ring-2"
              onChange={(event) => setName(event.currentTarget.value)}
              onBlur={(event) => rename(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <SaveIndicator
              status={status}
              onRetry={() => void autosaveRef.current?.retry()}
            />
            <Button
              variant="ghost"
              size="sm"
              title={m.projects_export_note()}
              onClick={() => downloadProject(name, store.getState().plan)}
            >
              <Download />
              {m.projects_export()}
            </Button>
            <LocaleSwitcher />
          </div>
        </>
      }
    />
  )
}

/** Tells whether the plan on screen is the plan in storage. */
function SaveIndicator(props: { status: SaveStatus; onRetry: () => void }) {
  const { status } = props
  if (status === 'error') {
    return (
      <span
        role="alert"
        className="text-destructive flex items-center gap-1.5 text-sm"
      >
        <CircleAlert className="size-4" aria-hidden="true" />
        {m.save_status_error()}
        <Button variant="outline" size="xs" onClick={props.onRetry}>
          {m.save_retry()}
        </Button>
      </span>
    )
  }
  const isSaved = status === 'saved'
  return (
    <span
      role="status"
      data-testid="save-status"
      className="text-muted-foreground flex items-center gap-1.5 text-sm"
    >
      {isSaved ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Loader className="size-4 animate-spin" aria-hidden="true" />
      )}
      {isSaved ? m.save_status_saved() : m.save_status_saving()}
    </span>
  )
}
